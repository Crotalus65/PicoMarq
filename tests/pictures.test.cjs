const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const pictures = require('../desktop/pictures.cjs');

// The smallest PNG there is, and another one that differs.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const OTHER = Buffer.concat([PNG, Buffer.from([0])]);

async function folder(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'picomarq-pictures-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return directory;
}

test('what counts as a picture, and how sizes are said', () => {
  for (const name of ['a.png', 'B.JPG', 'c.jpeg', 'd.gif', 'e.webp', 'f.svg']) assert.equal(pictures.isPictureFile(name), true, name);
  for (const name of ['a.md', 'b.txt', 'c.bmp', 'd.tiff', 'e', 'png']) assert.equal(pictures.isPictureFile(name), false, name);
  assert.equal(pictures.sizeText(1), '1 byte');
  assert.equal(pictures.sizeText(900), '900 bytes');
  assert.equal(pictures.sizeText(320 * 1024), '320 KB');
  assert.equal(pictures.sizeText(1.44 * 1024 * 1024), '1.4 MB');
  assert.equal(pictures.sizeText(25 * 1024 * 1024), '25 MB');
});

test('a link address is counted from the document folder and is safe inside Markdown', () => {
  const directory = path.join(path.sep, 'docs', 'book');
  assert.equal(pictures.linkAddress(directory, path.join(directory, 'pictures', 'photo.png')), 'pictures/photo.png');
  assert.equal(pictures.linkAddress(directory, path.join(directory, 'pictures', 'my photo (1).png')), 'pictures/my%20photo%20%281%29.png');
  assert.equal(pictures.linkAddress(directory, path.join(directory, 'fig', 'ümlaut & co.jpg')), 'fig/%C3%BCmlaut%20%26%20co.jpg');
  assert.equal(pictures.linkAddress(directory, path.join(directory, 'cover.png')), 'cover.png');
});

test('a picture outside the document folder is copied into "pictures"; one inside is linked where it is', async t => {
  const root = await folder(t);
  const document = path.join(root, 'book', 'chapter.md');
  await fs.mkdir(path.join(root, 'book', 'figures'), { recursive: true });
  await fs.mkdir(path.join(root, 'elsewhere'));
  await fs.writeFile(document, 'text');
  const outside = path.join(root, 'elsewhere', 'my photo.png');
  const inside = path.join(root, 'book', 'figures', 'map.png');
  await fs.writeFile(outside, PNG);
  await fs.writeFile(inside, PNG);

  assert.equal(await pictures.linkPicture(document, { file: outside }), 'pictures/my%20photo.png');
  assert.deepEqual(await fs.readFile(path.join(root, 'book', 'pictures', 'my photo.png')), PNG);
  // The original is copied, not moved.
  assert.deepEqual(await fs.readFile(outside), PNG);

  assert.equal(await pictures.linkPicture(document, { file: inside }), 'figures/map.png');
  assert.deepEqual(await fs.readdir(path.join(root, 'book', 'pictures')), ['my photo.png']);

  // The same picture again uses the file that is there; another picture of
  // the same name gets a name of its own.
  assert.equal(await pictures.linkPicture(document, { file: outside }), 'pictures/my%20photo.png');
  await fs.writeFile(outside, OTHER);
  assert.equal(await pictures.linkPicture(document, { file: outside }), 'pictures/my%20photo-2.png');
  assert.equal(await pictures.linkPicture(document, { file: outside }), 'pictures/my%20photo-2.png');
  assert.deepEqual((await fs.readdir(path.join(root, 'book', 'pictures'))).sort(), ['my photo-2.png', 'my photo.png']);
  assert.deepEqual(await fs.readFile(path.join(root, 'book', 'pictures', 'my photo.png')), PNG);

  // A picture that arrived as data.
  assert.equal(await pictures.linkPicture(document, { bytes: PNG, name: 'picture-20261207-101500.png' }), 'pictures/picture-20261207-101500.png');
});

test('a pasted picture gets a name of its own', () => {
  const now = new Date(2026, 11, 7, 9, 5, 3);
  assert.equal(pictures.pastedName('image.png', 'image/png', now), 'picture-20261207-090503.png');
  assert.equal(pictures.pastedName('', 'image/jpeg', now), 'picture-20261207-090503.jpg');
  assert.equal(pictures.pastedName('holiday.jpg', 'image/jpeg', now), 'holiday.jpg');
  assert.equal(pictures.pastedName('holiday.jpeg', 'image/jpeg', now), 'holiday.jpeg');
  assert.equal(pictures.pastedName('chart.bmp', 'image/png', now), 'chart.png');
  assert.equal(pictures.pastedName('a/b:c?.png', 'image/png', now), 'a-b-c-.png');
  assert.equal(pictures.safeName('  ..  '), 'picture');
});

test('embedding and taking an embedded picture apart again', async t => {
  const root = await folder(t);
  const file = path.join(root, 'dot.png');
  await fs.writeFile(file, PNG);
  const embedded = await pictures.embedPicture(file);
  assert.equal(embedded, `data:image/png;base64,${PNG.toString('base64')}`);
  assert.deepEqual(pictures.parseEmbedded(embedded), { type: 'image/png', bytes: PNG });
  assert.equal(pictures.parseEmbedded('data:text/html;base64,PGI+'), null);
  assert.equal(pictures.parseEmbedded('pictures/dot.png'), null);
  assert.equal(pictures.parseEmbedded('data:image/png;base64,'), null);
  await fs.writeFile(path.join(root, 'notes.md'), 'x');
  await assert.rejects(pictures.embedPicture(path.join(root, 'notes.md')), /not a picture/);
});

test('the kinds of picture address, and the file an address points to', async t => {
  const root = await folder(t);
  const document = path.join(root, 'book', 'chapter.md');
  assert.equal(pictures.addressKind('data:image/png;base64,AAAA'), 'embedded');
  assert.equal(pictures.addressKind('https://example.com/a.png'), 'web');
  assert.equal(pictures.addressKind('pictures/a.png'), 'relative');
  assert.equal(pictures.addressKind('../a.png'), 'relative');
  assert.equal(pictures.addressKind('C:\\Users\\a.png'), 'absolute');
  assert.equal(pictures.addressKind('/home/a.png'), 'absolute');
  assert.equal(pictures.addressKind('file:///home/a.png'), 'absolute');
  assert.equal(pictures.addressKind('blob:abc'), 'other');
  assert.equal(pictures.addressKind(''), 'none');

  assert.equal(pictures.resolvePicture(document, 'pictures/my%20photo%20%281%29.png'), path.join(root, 'book', 'pictures', 'my photo (1).png'));
  assert.equal(pictures.resolvePicture(document, '../cover.jpg?v=2#x'), path.join(root, 'cover.jpg'));
  assert.equal(pictures.resolvePicture(document, 'pictures/50%.png'), path.join(root, 'book', 'pictures', '50%.png'));
  assert.equal(pictures.resolvePicture(document, 'https://example.com/a.png'), null);
  assert.equal(pictures.resolvePicture(document, 'data:image/png;base64,AAAA'), null);
  // A document that has never been saved has no folder to count from.
  assert.equal(pictures.resolvePicture(null, 'pictures/a.png'), null);
  // Only pictures are read, whatever the address says.
  assert.equal(pictures.resolvePicture(document, '../secrets.txt'), null);
  assert.equal(pictures.resolvePicture(document, 'file:///etc/passwd'), null);
  // No file is fetched from another computer's shared folder.
  assert.equal(pictures.resolvePicture(document, 'file://server/share/a.png'), null);
  assert.equal(pictures.resolvePicture(document, 'file:////server/share/a.png'), null);
});

test('Save As to another folder brings the linked pictures along', async t => {
  const root = await folder(t);
  const from = path.join(root, 'old', 'doc.md');
  const to = path.join(root, 'new', 'doc.md');
  await fs.mkdir(path.join(root, 'old', 'pictures'), { recursive: true });
  await fs.mkdir(path.join(root, 'old', 'fig', 'deep'), { recursive: true });
  await fs.mkdir(path.join(root, 'new', 'pictures'), { recursive: true });
  await fs.writeFile(path.join(root, 'old', 'pictures', 'a b.png'), PNG);
  await fs.writeFile(path.join(root, 'old', 'fig', 'deep', 'c.png'), PNG);
  await fs.writeFile(path.join(root, 'old', 'pictures', 'there.png'), PNG);
  await fs.writeFile(path.join(root, 'new', 'pictures', 'there.png'), OTHER);
  await fs.writeFile(path.join(root, 'shared.png'), PNG);

  const result = await pictures.copyLinkedPictures(from, to, [
    'pictures/a%20b.png', 'pictures/a%20b.png', 'fig/deep/c.png', 'pictures/there.png', 'pictures/gone.png', '../shared.png',
    'https://example.com/x.png', 'data:image/png;base64,AAAA', '/abs/x.png',
  ]);
  assert.deepEqual(result, { copied: 2, present: 1, missing: 1, outside: 1 });
  assert.deepEqual(await fs.readFile(path.join(root, 'new', 'pictures', 'a b.png')), PNG);
  assert.deepEqual(await fs.readFile(path.join(root, 'new', 'fig', 'deep', 'c.png')), PNG);
  // A picture that was already there is not written over.
  assert.deepEqual(await fs.readFile(path.join(root, 'new', 'pictures', 'there.png')), OTHER);
});
