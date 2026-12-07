const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { _electron } = require('playwright');
const { expect } = require('playwright/test');

const root = process.env.PICOMARQ_TEST_APP || path.resolve(__dirname, '..');
const convert = 'Convert to Markdown…';
const plain = page => page.getByRole('textbox', { name: 'Plain text', exact: true });
const source = page => page.getByRole('textbox', { name: 'Markdown source', exact: true });
const rich = page => page.locator('.tiptap:visible');
const docId = page => page.locator('[data-document-id]').getAttribute('data-document-id');

async function launch(profile, files, errors) {
  const flags = process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : [];
  const app = await _electron.launch({ executablePath: require('electron'), args: [...flags, root, ...files],
    env: { ...process.env, SCRATCH_TEST_MODE: '1', SCRATCH_TEST_DATA: profile }, timeout: 20000 });
  const observe = page => page.on('pageerror', error => errors.push(error.message));
  app.windows().forEach(observe);
  app.on('window', observe);
  await app.evaluate(({ Menu, dialog }) => {
    global.saveRequests = [];
    global.saveReplies = [];
    dialog.showSaveDialog = async (_owner, options) => {
      global.saveRequests.push(options);
      if (!global.saveReplies.length) throw new Error('Unexpected Save dialog');
      const filePath = global.saveReplies.shift();
      return { canceled: filePath === null, filePath };
    };
    Menu.prototype.popup = function (options) { global.testMenu = { menu: this, options }; };
  });
  return app;
}

// Open the title-bar menu and click its real native item on the originating window.
async function menu(app, page, name, label) {
  const button = page.getByRole('button', { name, exact: true });
  await button.click();
  await expect.poll(() => app.evaluate(() => !!global.testMenu)).toBe(true);
  const labels = await app.evaluate((_electron, label) => {
    const { menu, options } = global.testMenu;
    global.testMenu = null;
    const labels = menu.items.map(item => item.label.replaceAll('&', ''));
    try {
      if (label) {
        const item = menu.items[labels.indexOf(label)];
        if (!item?.enabled) throw new Error('Missing menu item ' + label);
        item.click(item, options.window, options.window.webContents);
      }
      return labels;
    } finally { options.callback(); }
  }, label);
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  return labels;
}

async function newWindow(app, page, item) {
  const opened = app.waitForEvent('window');
  await menu(app, page, 'File', item);
  return opened;
}

const queueSave = (app, file) => app.evaluate((_electron, file) => { global.saveReplies.push(file); }, file);
const requests = app => app.evaluate(() => global.saveRequests);
async function renderedSourceFonts(page) {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('DOM.enable');
    await session.send('CSS.enable');
    const { root } = await session.send('DOM.getDocument');
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'textarea[aria-label="Markdown source"]' });
    const { node } = await session.send('DOM.describeNode', { nodeId, depth: 2, pierce: true });
    // Chromium paints a textarea's glyphs in its inner editing element.
    const inner = node.shadowRoots[0].children.find(child => child.nodeName === 'DIV');
    const { nodeIds } = await session.send('DOM.pushNodesByBackendIdsToFrontend', { backendNodeIds: [inner.backendNodeId] });
    return (await session.send('CSS.getPlatformFontsForNode', { nodeId: nodeIds[0] })).fonts;
  } finally { await session.detach(); }
}
async function stop(app) {
  const closed = app.waitForEvent('close');
  await app.evaluate(({ app }) => { setImmediate(() => app.exit(0)); });
  await closed;
}

async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'picomarq-convert-'));
  const profile = path.join(dir, 'profile');
  const txt = path.join(dir, 'Seminar notes.TXT');
  const md = path.join(dir, 'Seminar notes.md');
  const occupied = path.join(dir, 'Open elsewhere.md');
  const original = Buffer.from('\uFEFFNotes from class.\r\n');
  const edited = '# Field notes\n\nA **bold** word and "literal" -- punctuation...\n\nCafé  \n';
  const draft = '## Unsaved idea\n\nWrite *this* up.\n';
  const errors = [];
  let app;
  try {
    await fs.mkdir(profile);
    await fs.writeFile(path.join(profile, 'session.json'), JSON.stringify({ version: 1, documents: [],
      settings: { theme: { mode: 'light' }, editorFont: { baseFontFamily: 'serif' },
        plainTextFont: { baseFontFamily: 'system-sans' }, smartTypography: true } }));
    await fs.writeFile(txt, original);
    await fs.writeFile(occupied, '# Another document\n');
    app = await launch(profile, [txt], errors);
    const page = await app.firstWindow();
    await expect(plain(page)).toHaveValue('Notes from class.\n');
    await expect(plain(page)).toHaveCSS('font-family', /Segoe UI/);
    assert.deepEqual((await menu(app, page, 'View')).filter(Boolean), ['Zoom In','Zoom Out','Actual Size']);
    const initialId = await docId(page);
    const labels = await menu(app, page, 'File');
    assert.equal(labels[labels.indexOf('Save As…') + 1], convert);
    await plain(page).fill(edited);
    await queueSave(app, null);
    await menu(app, page, 'File', convert);
    await expect.poll(async () => (await requests(app)).length).toBe(1);
    const [dialog] = await requests(app);
    assert.equal(dialog.defaultPath, md);
    assert.deepEqual(dialog.filters, [{ name: 'Markdown', extensions: ['md', 'markdown'] }]);
    await expect(plain(page)).toHaveValue(edited);
    await assert.rejects(fs.access(md), { code: 'ENOENT' });

    await queueSave(app, txt);
    await menu(app, page, 'File', convert);
    await expect(page.getByText(/Choose a separate \.md or \.markdown file/)).toBeVisible();
    await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, occupied);
    await newWindow(app, page, 'Open…');
    await queueSave(app, occupied);
    await menu(app, page, 'File', convert);
    await expect(page.getByText(/already open in another window/)).toBeVisible();
    assert.equal(await fs.readFile(occupied, 'utf8'), '# Another document\n');
    await expect(plain(page)).toHaveValue(edited);

    await queueSave(app, md);
    await menu(app, page, 'File', convert);
    await expect(rich(page).getByRole('heading', { level: 1 })).toHaveText('Field notes');
    await expect(rich(page).locator('strong')).toHaveText('bold');
    await expect(rich(page)).toHaveCSS('font-family', /Georgia/);
    await expect(page.locator('[data-formatting-toolbar] button').first()).toBeVisible();
    assert.equal(await docId(page), initialId);
    assert.equal(app.windows().length, 2);
    assert(!(await menu(app, page, 'File')).includes(convert));
    assert.equal(await fs.readFile(md, 'utf8'), edited);
    assert.deepEqual(await fs.readFile(txt), original);

    assert((await menu(app, page, 'View')).includes('Customize Toolbar…'));
    await menu(app, page, 'View', 'Markdown Source');
    await expect(source(page)).toHaveValue(edited);
    await expect(source(page)).toHaveCSS('font-family', /^"IBM Plex Mono", monospace$/);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const fonts = await renderedSourceFonts(page);
    assert(fonts.some(font => font.familyName === 'IBM Plex Mono' && font.isCustomFont && font.glyphCount > 0));
    await source(page).fill(edited + 'Another line.');
    await menu(app, page, 'File', 'Save');
    await expect.poll(() => fs.readFile(md, 'utf8')).toBe(edited + 'Another line.');
    assert.deepEqual(await fs.readFile(txt), original);

    const existingDraft = await newWindow(app, page, 'New');
    await expect(rich(existingDraft)).toBeVisible();
    const scratch = await newWindow(app, existingDraft, 'New Plain Text…');
    assert.deepEqual((await menu(app, scratch, 'View')).filter(Boolean), ['Zoom In','Zoom Out','Actual Size']);
    assert((await menu(app, existingDraft, 'View')).includes('Markdown Source'));
    await plain(scratch).fill(draft);
    const scratchId = await docId(scratch);
    const openCount = app.windows().length;
    const dialogCount = (await requests(app)).length;
    await menu(app, scratch, 'File', convert);
    await expect(rich(scratch).getByRole('heading', { level: 2 })).toHaveText('Unsaved idea');
    await expect(rich(scratch).locator('em')).toHaveText('this');
    await expect(scratch.locator('footer')).toContainText('Unsaved changes');
    assert.equal(await docId(scratch), scratchId);
    assert.equal(app.windows().length, openCount);
    assert.equal((await requests(app)).length, dialogCount);
    assert(!(await menu(app, scratch, 'File')).includes(convert));
    await expect.poll(async () => {
      const state = JSON.parse(await fs.readFile(path.join(profile, 'session.json'), 'utf8'));
      const doc = state.documents.find(entry => entry.id === scratchId);
      return [doc?.name, doc?.path, doc?.content, doc?.view.sourceMode];
    }).toEqual(['Untitled 2', null, draft, false]);

    await stop(app);
    app = await launch(profile, [], errors);
    let recovered;
    await expect.poll(async () => {
      for (const page of app.windows()) {
        const ids = await page.locator('[data-document-id]').evaluateAll(nodes => nodes.map(node => node.dataset.documentId));
        if (ids.includes(scratchId)) { recovered = page; return true; }
      }
      return false;
    }, { timeout: 12000 }).toBe(true);
    await expect(rich(recovered).getByRole('heading', { level: 2 })).toHaveText('Unsaved idea');
    const target = path.join(dir, 'Draft.markdown');
    await queueSave(app, target);
    const nativeWindow = await app.browserWindow(recovered);
    try {
      await nativeWindow.evaluate(win => {
        win.focus();
        win.webContents.focus();
        const modifiers = [process.platform === 'darwin' ? 'meta' : 'control'];
        win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 's', modifiers });
        win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 's', modifiers });
      });
    } finally { await nativeWindow.dispose(); }
    await expect.poll(() => fs.readFile(target, 'utf8').catch(() => null)).toBe(draft);
    assert.equal((await requests(app))[0].defaultPath, 'Untitled 2.md');
    await expect(recovered.locator('footer')).not.toContainText('Unsaved changes');

    await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, txt);
    const ordinary = await newWindow(app, recovered, 'Open…');
    await expect(plain(ordinary)).toHaveValue('Notes from class.\n');
    await queueSave(app, path.join(dir, 'Ordinary save.md'));
    await menu(app, ordinary, 'File', 'Save As…');
    await expect(source(ordinary)).toHaveValue('Notes from class.\n');
    assert((await menu(app, ordinary, 'View')).includes('Customize Toolbar…'));
    await queueSave(app, path.join(dir, 'Back to plain.txt'));
    await menu(app, ordinary, 'File', 'Save As…');
    await expect(plain(ordinary)).toHaveValue('Notes from class.\n');
    assert.deepEqual((await menu(app, ordinary, 'View')).filter(Boolean), ['Zoom In','Zoom Out','Actual Size']);
    assert.deepEqual(await fs.readFile(txt), original);
    assert.deepEqual(errors, []);
    console.log('PASS: File menu, saved and untitled conversion, cancel and rejected paths, exact text, bundled source font, recovery, first Ctrl+S and ordinary Save As.');
  } finally {
    if (app) await stop(app).catch(() => {});
    await fs.rm(dir, { recursive: true, force: true });
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
