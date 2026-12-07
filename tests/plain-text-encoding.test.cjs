const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { readDocument, writeDocument } = require('../desktop/store.cjs');

async function sample(t, bytes) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'picomarq-encoding-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, 'Notes.TXT');
  await fs.writeFile(file, bytes);
  return file;
}

// Independent byte fixtures, including characters that have different values in Latin-1.
const westernText = '“Café” — €5…\r\nFrançois’s notes.\r\n';
const westernFile = Buffer.from('93436166e9942097208035850d0a4672616ee76f69739273206e6f7465732e0d0a', 'hex');
test('Windows-1252 punctuation and accents survive opening, editing and reopening', async t => {
  const file = await sample(t, westernFile);
  const opened = await readDocument(file);
  assert.equal(opened.content, westernText.replaceAll('\r\n', '\n'));
  await writeDocument(file, opened.content, opened.diskContent);
  assert.deepEqual(await fs.readFile(file), westernFile);
  const edited = opened.content + '£3\n';
  await writeDocument(file, edited, opened.diskContent);
  assert.deepEqual(await fs.readFile(file), Buffer.concat([westernFile, Buffer.from([0xa3, 0x33, 0x0d, 0x0a])]));
  assert.equal((await readDocument(file)).content, edited);
});

for (const order of ['LE', 'BE']) {
  function utf16(s) {
    const bytes = Buffer.from(s, 'utf16le');
    return order === 'BE' ? bytes.swap16() : bytes;
  }
  for (const marked of [true, false]) {
    test(`UTF-16${order}, ${marked ? 'with' : 'without'} a signature, keeps characters and line endings`, async t => {
      const signature = marked ? '\uFEFF' : '';
      const raw = 'Año\r\n“Draft” 漢字 📚\rsecond\n';
      const original = utf16(signature + raw);
      const file = await sample(t, original);
      const doc = await readDocument(file);
      assert.equal(doc.content, 'Año\n“Draft” 漢字 📚\nsecond\n');
      await writeDocument(file, doc.content, doc.diskContent);
      assert.deepEqual(await fs.readFile(file), original);
      const edited = doc.content + '中文\n';
      await writeDocument(file, edited, doc.diskContent);
      assert.deepEqual(await fs.readFile(file), utf16(signature + edited.replaceAll('\n', '\r\n')));
      assert.equal((await readDocument(file)).content, edited);
    });
  }
  test(`UTF-16${order} gets a signature if an edit removes the detectable byte pattern`, async t => {
    const file = await sample(t, utf16('Old English text'));
    const result = await writeDocument(file, '日本語', 'Old English text');
    assert.equal(result.content, '日本語');
    assert.deepEqual(await fs.readFile(file), utf16('\uFEFF日本語'));
  });
}

test('UTF-8 takes precedence when the same bytes could be Windows-1252', async t => {
  const original = Buffer.from('Māori, café, and 日本語\r', 'utf8');
  const file = await sample(t, original);
  const doc = await readDocument(file);
  assert.equal(doc.content, 'Māori, café, and 日本語\n');
  const next = doc.content + '✓\n';
  await writeDocument(file, next, doc.content);
  assert.deepEqual(await fs.readFile(file), Buffer.from(next.replaceAll('\n', '\r')));
});

test('a second U+FEFF is literal text after a byte-order mark', async t => {
  for (const encoding of ['utf8', 'utf16le']) {
    const original = Buffer.from('\uFEFF\uFEFFarchive\r\n', encoding);
    const file = await sample(t, original);
    const doc = await readDocument(file);
    assert.equal(doc.content, '\uFEFFarchive\n');
    await writeDocument(file, doc.content + 'é', doc.content);
    assert.deepEqual(await fs.readFile(file), Buffer.concat([original, Buffer.from('é', encoding)]));
  }
});

test('saving an unrepresentable edit leaves the original intact and Save As can keep every character', async t => {
  const file = await sample(t, westernFile);
  const { content } = await readDocument(file);
  const edited = content + '東京 📚';
  await assert.rejects(writeDocument(file, edited, content), /Windows-1252 cannot store/);
  const canceled = await writeDocument(file, edited, content, false, { confirmUtf8: async () => false });
  assert.deepEqual(canceled, { canceled: true });
  assert.deepEqual(await fs.readFile(file), westernFile);
  const copy = path.join(path.dirname(file), 'Unicode.txt');
  await writeDocument(copy, edited);
  assert.deepEqual(await fs.readFile(copy), Buffer.from(edited, 'utf8'));
  assert.equal((await readDocument(copy)).content, edited);
});

test('an edit whose Western bytes would reopen as different text is caught before writing', async t => {
  const file = await sample(t, westernFile);
  const { content } = await readDocument(file);
  await assert.rejects(writeDocument(file, 'Ã©', content), /would reopen with different characters/);
  assert.deepEqual(await fs.readFile(file), westernFile);
});

test('accepting a UTF-8 conversion saves the new character, Windows line endings and a signature', async t => {
  const file = await sample(t, westernFile);
  const { content } = await readDocument(file);
  const edited = content + '📚\n';
  const saved = await writeDocument(file, edited, content, false, {
    confirmUtf8: async reason => { assert.match(reason, /Windows-1252.*📚/); return true; },
  });
  assert.equal(saved.content, edited);
  assert.deepEqual(await fs.readFile(file), Buffer.from('\uFEFF' + edited.replaceAll('\n', '\r\n')));
  assert.equal((await readDocument(file)).content, edited);
});

test('a change while the conversion dialog is open triggers a fresh conflict even after an earlier Overwrite choice', async t => {
  const file = await sample(t, westernFile);
  const edited = 'Arabic: سعد';
  const saved = await writeDocument(file, edited, 'earlier draft', true, {
    confirmUtf8: async () => { await fs.writeFile(file, 'outside edit'); return true; },
  });
  assert.deepEqual(saved, { conflict: true });
  assert.deepEqual(await fs.readFile(file), Buffer.from('outside edit'));
});

test('invalid marked Unicode, unsupported UTF-32, and binary data cannot overwrite the original', async t => {
  const examples = [
    'efbbbf93', 'fffe41', 'feffd800', 'fffe000041000000', '0000feff00000041',
    '504b030414000000ff00', '81939294ff', '4100420043000100',
  ];
  for (const hex of examples) {
    const bytes = Buffer.from(hex, 'hex');
    const file = await sample(t, bytes);
    await assert.rejects(readDocument(file));
    await assert.rejects(writeDocument(file, 'overwrite', '', true));
    assert.deepEqual(await fs.readFile(file), bytes);
  }
});

test('a null character or an incomplete surrogate cannot partially replace a valid file', async t => {
  const file = await sample(t, Buffer.from('draft'));
  for (const edited of ['a\0b', '\ud800']) {
    await assert.rejects(writeDocument(file, edited, 'draft'));
    assert.deepEqual(await fs.readFile(file), Buffer.from('draft'));
  }
});

test('a competing edit in a legacy file still triggers conflict, and a forced save uses the current disk format', async t => {
  const file = await sample(t, westernFile);
  const opened = await readDocument(file);
  const external = Buffer.from('\uFEFFExternal revision\r\n', 'utf16le');
  await fs.writeFile(file, external);
  assert.deepEqual(await writeDocument(file, 'new\n', opened.content), { conflict: true });
  assert.deepEqual(await fs.readFile(file), external);
  assert.equal((await writeDocument(file, 'new\n', opened.content, true)).conflict, false);
  assert.deepEqual(await fs.readFile(file), Buffer.from('\uFEFFnew\r\n', 'utf16le'));
});

// 1.7.0: Markdown files get the same care as text files.
async function markdownSample(t, bytes, name = 'Chapter.md') {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'picomarq-encoding-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, name);
  await fs.writeFile(file, bytes);
  return file;
}

test('a Windows-1252 Markdown file opens with its accents and quotes, and a save keeps the encoding', async t => {
  const file = await markdownSample(t, westernFile);
  const opened = await readDocument(file);
  assert.equal(opened.content, westernText.replaceAll('\r\n', '\n'));
  await writeDocument(file, opened.content + 'More.\n', opened.diskContent);
  assert.deepEqual(await fs.readFile(file), Buffer.concat([westernFile, Buffer.from('More.\r\n', 'latin1')]));
});

test('a Markdown file keeps its Windows line endings and its UTF-8 signature', async t => {
  const original = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('# Title\r\n\r\nFirst.\r\n')]);
  const file = await markdownSample(t, original);
  const opened = await readDocument(file);
  assert.equal(opened.content, '# Title\n\nFirst.\n');
  await writeDocument(file, '# Title\n\nFirst.\n\nSecond.\n', opened.diskContent);
  assert.deepEqual(await fs.readFile(file), Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('# Title\r\n\r\nFirst.\r\n\r\nSecond.\r\n')]));
});

test('a UTF-16 Markdown file opens as text and is saved back as UTF-16', async t => {
  const original = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('# Title\r\n\r\nA paragraph.\r\n', 'utf16le')]);
  const file = await markdownSample(t, original);
  const opened = await readDocument(file);
  assert.equal(opened.content, '# Title\n\nA paragraph.\n');
  await writeDocument(file, '# Title\n\nA paragraph. More.\n', opened.diskContent);
  assert.deepEqual(await fs.readFile(file), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('# Title\r\n\r\nA paragraph. More.\r\n', 'utf16le')]));
});

test('a new Markdown file is UTF-8 with plain line endings, as before', async t => {
  const file = await markdownSample(t, Buffer.from('placeholder'));
  await fs.rm(file);
  await writeDocument(file, '# Café\n\n“Quoted”\n');
  assert.deepEqual(await fs.readFile(file), Buffer.from('# Café\n\n“Quoted”\n', 'utf8'));
});

test('a file that is not text is refused under a Markdown or any other name, and is never written over', async t => {
  const zip = Buffer.from('504b030414000000080000002100ffee00000000', 'hex');
  for (const name of ['report.docx', 'renamed.md', 'no-extension']) {
    const file = await markdownSample(t, zip, name);
    await assert.rejects(readDocument(file));
    await assert.rejects(writeDocument(file, 'overwrite', '', true));
    await assert.rejects(writeDocument(file, 'save as onto it'));
    assert.deepEqual(await fs.readFile(file), zip);
  }
});
