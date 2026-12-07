// Exercise the two profiles in real Electron windows. Start Xvfb first on Linux.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { _electron } = require('playwright');
const { expect } = require('playwright/test');

const root = process.env.PICOMARQ_TEST_APP || path.join(__dirname, '..');
const plainArea = page => page.getByRole('textbox', { name: 'Plain text', exact: true });
const richArea = page => page.locator('.tiptap:visible');
const markdownPanel = page => page.locator('[data-typography="markdown"]');
const textPanel = page => page.locator('[data-typography="text"]');
const back = page => page.getByRole('button', { name: 'Back to document', exact: true }).click();

async function send(app, page, action) {
  const window = await app.browserWindow(page);
  try {
    await window.evaluate((w, command) => w.webContents.send('scratch:command', { action: command }), action);
  } finally { await window.dispose(); }
}

async function newWithShortcut(app, page) {
  const window = await app.browserWindow(page);
  const opened = app.waitForEvent('window', { timeout: 6000 });
  try {
    await window.evaluate(w => {
      w.focus();
      w.webContents.focus();
      const modifiers = [process.platform === 'darwin' ? 'meta' : 'control'];
      w.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'N', modifiers });
      w.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'N', modifiers });
    });
    return await opened;
  } finally { await window.dispose(); }
}

async function run() {
  const work = await fs.mkdtemp(path.join(os.tmpdir(), 'picomarq-typography-'));
  const profile = path.join(work, 'profile');
  const mdFile = path.join(work, 'notes.md');
  const txtFile = path.join(work, 'notes.txt');
  const sample = 'a--b a—b -- —\n"t" “t” ... …\n';
  const encode = text => '\uFEFF' + text.replaceAll('\n', '\r\n');
  const legacy = { baseFontFamily: 'serif', systemFontFamily: '', baseFontSize: 19, boldWeight: 700, lineHeight: 1.8 };
  await fs.mkdir(profile);
  await fs.writeFile(path.join(profile, 'session.json'), JSON.stringify({
    version: 1, settings: { theme: { mode: 'light' }, editorFont: legacy, smartTypography: true }, documents: [],
  }));
  await fs.writeFile(mdFile, '# Field notes\n\nA **new** question.\n');
  await fs.writeFile(txtFile, encode(sample));
  const errors = [];
  const launch = async file => {
    const app = await _electron.launch({ executablePath: require('electron'),
      args: [...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : []), root, file],
      env: { ...process.env, SCRATCH_TEST_MODE: '1', SCRATCH_TEST_DATA: profile }, timeout: 20000 });
    app.on('window', page => page.on('pageerror', error => errors.push(error.message)));
    return app;
  };
  let app;
  try {
    app = await launch(mdFile);
    const md = await app.firstWindow();
    await expect(richArea(md)).toHaveCSS('padding-top', '16px');
    await expect(richArea(md)).toHaveCSS('font-size', '19px');
    await send(app, md, 'settings');
    await expect(md.getByRole('button', { name: 'Markdown', exact: true })).toHaveAttribute('aria-expanded', 'true');
    await expect(md.getByRole('button', { name: 'Plain Text', exact: true })).toHaveAttribute('aria-expanded', 'false');
    await expect(markdownPanel(md).getByLabel('Font size (px)')).toHaveValue('19');
    // Smart Typography is under Writing since 1.7.0, no longer in the Markdown panel.
    await expect(markdownPanel(md).getByRole('switch')).toHaveCount(0);
    await expect(md.getByRole('switch', { name: 'Smart Typography' })).toHaveAttribute('aria-checked', 'true');
    await back(md);

    await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, txtFile);
    const opening = app.waitForEvent('window');
    await send(app, md, 'open');
    const txt = await opening;
    const text = plainArea(txt);
    await expect(text).toHaveValue(sample);
    const editLabels = await app.evaluate(({ Menu }) => Menu.getApplicationMenu().getMenuItemById('edit').submenu.items.map(item => item.label));
    assert(!editLabels.some(label => label.replaceAll('&', '').includes('Smart Typography')));
    await expect(text).toHaveCSS('padding-top', '16px');
    await expect(text).toHaveCSS('font-size', '14px');
    await expect(text).toHaveCSS('font-weight', '400');
    await expect(text).toHaveAttribute('wrap', 'soft');
    await expect.poll(() => txt.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].some(f => f.family.includes('IBM Plex Mono') && f.weight === '400' && f.status === 'loaded');
    })).toBe(true);

    await send(app, txt, 'settings');
    await expect(txt.getByRole('button', { name: 'Plain Text', exact: true })).toHaveAttribute('aria-expanded', 'true');
    await expect(txt.getByRole('button', { name: 'Markdown', exact: true })).toHaveAttribute('aria-expanded', 'false');
    await expect(textPanel(txt).getByRole('switch')).toHaveCount(0);
    await expect(txt.getByRole('button', { name: 'Refresh fonts' })).toHaveCount(1);
    await txt.getByRole('button', { name: 'Markdown', exact: true }).click();
    const fonts = textPanel(txt).getByLabel('Font', { exact: true });
    await expect.poll(() => fonts.locator('optgroup[label="Installed system fonts"] option').count()).toBeGreaterThan(0);
    assert.deepEqual(await fonts.locator('option').allTextContents(), await markdownPanel(txt).getByLabel('Font', { exact: true }).locator('option').allTextContents());
    await fonts.selectOption('serif');
    await textPanel(txt).getByLabel('Font size (px)').fill('18');
    await textPanel(txt).getByLabel('Line spacing').fill('1.9');
    await textPanel(txt).getByLabel('Text weight').selectOption('500');
    const preview = txt.getByRole('group', { name: 'Plain Text preview' });
    await expect(preview).toHaveCSS('font-size', '18px');
    await expect(preview).toHaveCSS('font-weight', '500');
    await expect(preview).toHaveCSS('line-height', '34.2px');
    await expect(md.locator('.tiptap:visible')).toHaveCSS('font-size', '19px');
    await back(txt);
    await expect(text).toHaveCSS('font-family', /Georgia/);
    await expect(text).toHaveCSS('font-size', '18px');

    const scratch = await newWithShortcut(app, txt);
    const scratchText = plainArea(scratch);
    await expect(scratchText).toHaveValue('');
    await scratchText.pressSequentially('"plain" -- ...');
    await expect(scratchText).toHaveValue('"plain" -- ...');
    await send(app, scratch, 'smart-typography');
    await expect(scratchText).toHaveValue('"plain" -- ...');
    await scratchText.fill('');

    await send(app, md, 'source');
    await expect(md.getByRole('textbox', { name: 'Markdown source' })).toBeVisible();
    const newMd = await newWithShortcut(app, md);
    await expect(richArea(newMd)).toBeVisible();

    await send(app, txt, 'replace');
    const find = txt.getByPlaceholder('Find…');
    const replacement = txt.getByPlaceholder('Replace with…');
    await find.fill('--');
    await expect(txt.getByText('1/2', { exact: true })).toBeVisible();
    await replacement.fill('...');
    await replacement.press('Enter');
    await expect(text).toHaveValue(sample.replace('--', '...'));
    await replacement.fill('"literal"');
    await replacement.press('Control+Enter');
    const changed = sample.replace('--', '...').replace('--', '"literal"');
    await expect(text).toHaveValue(changed);
    await find.press('Escape');
    await send(app, txt, 'save');
    await expect.poll(() => fs.readFile(txtFile, 'utf8')).toBe(encode(changed));
    await app.close();
    app = undefined;

    app = await launch(txtFile);
    let reopened;
    await expect.poll(async () => {
      for (const candidate of app.windows()) {
        const paths = await candidate.locator('footer span[title]').evaluateAll(elements => elements.map(el => el.title));
        if (paths.includes(txtFile)) { reopened = candidate; return true; }
      }
      return false;
    }, { timeout: 12000 }).toBe(true);
    await expect(plainArea(reopened)).toHaveCSS('font-size', '18px');
    await send(app, reopened, 'settings');
    await textPanel(reopened).getByRole('button', { name: 'Reset to defaults' }).click();
    await expect(textPanel(reopened).getByLabel('Font size (px)')).toHaveValue('14');
    await expect(textPanel(reopened).getByLabel('Font', { exact: true })).toHaveValue('ibm-plex-mono');
    await reopened.getByRole('button', { name: 'Markdown', exact: true }).click();
    await expect(markdownPanel(reopened).getByLabel('Font size (px)')).toHaveValue('19');
    assert.deepEqual(errors, []);
    console.log('PASS: profile migration, font loading and choices, previews, padding, wrap, literal editing and replacement, Ctrl+N in both formats, save/restart and independent reset.');
  } finally {
    if (app) await app.evaluate(({ app }) => app.exit()).catch(() => {});
    // The program may still be writing its last files as it goes: try again for a moment.
    await fs.rm(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
