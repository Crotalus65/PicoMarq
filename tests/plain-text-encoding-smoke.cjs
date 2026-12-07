const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { _electron } = require('playwright');
const { expect } = require('playwright/test');

async function command(app, page, action) {
  const window = await app.browserWindow(page);
  try { await window.evaluate((w, action) => w.webContents.send('scratch:command', { action }), action); }
  finally { await window.dispose(); }
}

async function main() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'picomarq-encoding-ui-'));
  const western = path.join(dir, 'Western.txt');
  const unicode = path.join(dir, 'Unicode.txt');
  const original = Buffer.from('93436166e9940d0a', 'hex');
  const utf16be = s => Buffer.from('\uFEFF' + s, 'utf16le').swap16();
  const errors = [];
  let app;
  try {
    await fs.writeFile(western, original);
    await fs.writeFile(unicode, utf16be('日本語\r\n'));
    const flags = process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : [];
    if (process.platform === 'linux' && !process.env.DISPLAY) flags.push('--ozone-platform=headless', '--headless');
    const root = process.env.PICOMARQ_TEST_APP || path.resolve(__dirname, '..');
    app = await _electron.launch({ executablePath: require('electron'), args: [...flags, root, western],
      env: { ...process.env, SCRATCH_TEST_MODE: '1', SCRATCH_TEST_DATA: path.join(dir, 'profile') } });
    const page = await app.firstWindow();
    page.on('pageerror', e => errors.push(e.message));
    const editor = page.getByRole('textbox', { name: 'Plain text', exact: true });
    await expect(editor).toHaveValue('“Café”\n');
    await app.evaluate(({ dialog }, nextFile) => {
      global.encodingPrompts = [];
      global.encodingResponse = 1;
      global.saveOnClose = false;
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [nextFile] });
      dialog.showMessageBox = async (_owner, options) => {
        if (options.title === 'Save as UTF-8?') {
          global.encodingPrompts.push(options);
          return { response: global.encodingResponse };
        }
        if (options.message === 'Revert to the saved file?') return { response: 0 };
        if (options.title === 'Save changes?') return { response: global.saveOnClose ? 0 : 1 };
        throw new Error('Unexpected dialog ' + options.message);
      };
    }, unicode);
    await editor.fill('“Café”\n£\n');
    await command(app, page, 'save');
    const editedWestern = Buffer.concat([original, Buffer.from([0xa3, 13, 10])]);
    await expect.poll(() => fs.readFile(western)).toEqual(editedWestern);
    const extended = '“Café”\n£\n東京 📚';
    await editor.fill(extended);
    await command(app, page, 'save');
    await expect.poll(() => app.evaluate(() => global.encodingPrompts.length)).toBe(1);
    const prompt = await app.evaluate(() => global.encodingPrompts[0]);
    assert.deepEqual(prompt.buttons, ['Save in UTF-8', 'Cancel']);
    assert.equal(prompt.cancelId, 1);
    await expect(editor).toHaveValue(extended);
    await expect(page.getByRole('contentinfo')).toContainText('Unsaved changes');
    assert.deepEqual(await fs.readFile(western), editedWestern);
    await app.evaluate(() => { global.saveOnClose = true; });
    await command(app, page, 'close-document');
    await expect.poll(() => app.evaluate(() => global.encodingPrompts.length)).toBe(2);
    await expect(editor).toHaveValue(extended);
    assert.deepEqual(await fs.readFile(western), editedWestern);
    await app.evaluate(() => { global.saveOnClose = false; });
    await app.evaluate(() => { global.encodingResponse = 0; });
    await command(app, page, 'save');
    await expect.poll(() => fs.readFile(western)).toEqual(Buffer.from('\uFEFF' + extended.replaceAll('\n', '\r\n')));
    await expect(page.getByRole('contentinfo')).not.toContainText('Unsaved changes');

    const opening = app.waitForEvent('window');
    await command(app, page, 'open');
    const second = await opening;
    second.on('pageerror', e => errors.push(e.message));
    const other = second.getByRole('textbox', { name: 'Plain text', exact: true });
    await expect(other).toHaveValue('日本語\n');
    await other.fill('日本語\nSecond line\n');
    await command(app, second, 'save');
    await expect.poll(() => fs.readFile(unicode)).toEqual(utf16be('日本語\r\nSecond line\r\n'));
    await other.fill('discard this edit');
    await command(app, second, 'revert');
    await expect(other).toHaveValue('日本語\nSecond line\n');
    assert.deepEqual(errors, []);
    console.log('PASS: launch with a Windows-1252 file, edit and save, cancel and accept conversion, open UTF-16BE, save and revert.');
  } finally {
    if (app) await app.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
