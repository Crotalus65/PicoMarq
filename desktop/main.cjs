const {validateToolbar,parseToolbar,serializeToolbar}=require('./toolbar-config.cjs');
const { app, BrowserWindow, Menu, dialog, ipcMain, clipboard, shell, nativeImage, nativeTheme, screen, session } = require('electron');
const path = require('node:path');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const { pathToFileURL } = require('node:url');
const { atomicWrite, createStore, readDocument, writeDocument, restoreBounds } = require('./store.cjs');
const { installedFonts } = require('./fonts.cjs');
const { refusesRequest } = require('./shared-folders.cjs');
// The last requests that were refused; read by tests/pictures-smoke.cjs.
const refusedRequests = [];
globalThis.picomarqRefusedRequests = refusedRequests;
const { captureTheme, parseTheme, fallbackFont, defaultAppearance } = require('./theme-presets.cjs');
const { recentFiles } = require('./recent.cjs');
const { profileDirectory } = require('./profile.cjs');
const { contextMenuTemplate, sanitizeExtras } = require('./context-menu.cjs');
const { shouldRestoreSession } = require('./startup.cjs');
const { aboutDialog, aboutLink } = require('./about.cjs');
const { dictionaryWords, clearDictionaryDialog } = require('./dictionary.cjs');
const { registerFileTypes, defaultAppsUri } = require('./windows-associations.cjs');
const pictures = require('./pictures.cjs');

app.setName('PicoMarQ');
app.setAppUserModelId('io.picomarq.markdown');
// Spell-check opened files and pasted text, not only what is typed. Recent
// Chromium versions skip spelling in a text box that a script focused and in
// text the user did not type, so that websites cannot probe the words in
// the user's dictionary (explainers-by-googlers.github.io/user-dictionary-leaks).
// PicoMarQ focuses its editor itself when a document opens and inserts pastes
// itself, so neither was checked. PicoMarQ shows no websites, so the rule
// protects nothing here. This Chromium switch lifts it (Electron 44.6.0,
// Chromium 152; tests/spelling-smoke.cjs fails if a later Electron drops it).
app.commandLine.appendSwitch('enable-features', 'UnrestrictSpellingAndGrammarForTesting');
const userData = process.env.SCRATCH_TEST_DATA || profileDirectory(app.getPath('appData'));
fsSync.mkdirSync(userData, { recursive: true });
app.setPath('userData', userData);
app.setPath('sessionData', userData);
const store = createStore(userData);
const windows = new Map(); // webContents id -> one independently owned document
const savingPaths = new Map();
let initialized = false;
let pendingLaunches = [];
let openQueue = Promise.resolve();
let closeQueue = Promise.resolve();
let startupReady = Promise.resolve();
let quitting = null;
let quitCommitted = false;

function pathKey(file) {
  let resolved = path.resolve(file);
  try { resolved = fsSync.realpathSync.native(resolved); } catch { /* A Save As target may not exist yet. */ }
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}
function recordFor(window) { return window && windows.get(window.webContents?.id); }
function focusedRecord() { return recordFor(BrowserWindow.getFocusedWindow()) || [...windows.values()].find(record => record.id === store.get().activeDocumentId) || windows.values().next().value; }
function command(record, action, extra = {}) {
  if (!record || record.window.isDestroyed()) return;
  const value = { action, ...extra };
  if (record.ready) record.window.webContents.send('scratch:command', value);
  else record.commands.push(value);
}
function grant(record, file) {
  if (file) { file = path.resolve(file); record.allowed.add(pathKey(file)); }
  return file;
}
function approvedPath(record, file) {
  if (typeof file !== 'string' || !record.allowed.has(pathKey(file))) throw new Error('Choose this file with Open or Save As first.');
  return path.resolve(file);
}
function currentDocument(record) { return store.get().documents.find(doc => doc.id === record.id); }
function isPlainTextDocument(doc) { return /\.txt$/i.test(doc?.path ?? doc?.name ?? ''); }
function isPlainTextWindow(record) { return !!record && isPlainTextDocument(currentDocument(record)); }
function windowIcon(plainText) {
  const win = process.platform === 'win32';
  if (plainText) return path.join(__dirname, 'icons', win ? 'text-window.ico' : 'text-window.png');
  return path.join(__dirname, '..', win ? 'app.ico' : 'app-icon.png');
}
function refreshDocumentMode(record) {
  const plainText = isPlainTextWindow(record);
  if (plainText !== record.plainText && !record.window.isDestroyed()) {
    record.window.setIcon(windowIcon(plainText));
    record.plainText = plainText;
  }
  buildMenu();
}
function geometry(record) { return { ...record.window.getNormalBounds(), maximized: record.window.isMaximized() }; }
function validateSnapshot(record, args) {
  const doc = args.documents?.[0];
  if (args.documents?.length !== 1 || !doc || doc.id !== record.id || typeof doc.content !== 'string' || typeof doc.diskContent !== 'string') throw new Error('Invalid document session.');
  if (doc.path) approvedPath(record, doc.path);
  if ((doc.path ? pathKey(doc.path) : null) !== (record.path ? pathKey(record.path) : null)) throw new Error('A document path can only change through Save As.');
  return { ...doc, path: record.path, view: { ...doc.view, settingsOpen: args.settingsOpen === true }, window: geometry(record) };
}
function assertOpeningAllowed() { if (quitting) throw new Error('Finish closing the application before opening another document.'); }
function enqueueOpen(task) {
  const result = openQueue.catch(() => {}).then(task);
  openQueue = result.catch(() => {});
  return result;
}

// What the page says about the window when it opens a menu: which commands
// are switched on (Bold with the caret in bold text) and which are out of
// reach (table commands outside a table, formatting in Markdown Source).
function menuStateFrom(state) {
  const names = list => new Set(Array.isArray(list) ? list.filter(name => typeof name === 'string').slice(0, 200) : []);
  return { source: state?.source === true, active: names(state?.active), disabled: names(state?.disabled) };
}
function menuFor(record, state = null) {
  // Native accelerators target their invoking window; popups retain their owner.
  const action = name => (_item, window) => command(recordFor(window) || record, name);
  const recents = store.get().recentFiles;
  const plainText = isPlainTextWindow(record);
  const settings = store.get().settings;
  const { source, active, disabled } = menuStateFrom(state);
  // The Insert and Format menus hold the toolbar's commands, by their ids
  // (src/components/editor/ToolbarCommands.tsx), so each does the same thing
  // from a menu as from the toolbar. Their keys belong to the editor: the
  // menu shows them and does not take them over.
  const run = id => (_item, window) => command(recordFor(window) || record, 'toolbar-command', { id });
  const item = (id, label, accelerator) => ({ label, enabled: !disabled.has(id), click: run(id), ...(accelerator ? { accelerator, registerAccelerator: false } : {}) });
  const toggle = (id, label, accelerator) => ({ ...item(id, label, accelerator), type: 'checkbox', checked: active.has(id) });
  const separator = { type: 'separator' };
  return Menu.buildFromTemplate([
    { id: 'file', label: '&File', submenu: [
      { label: '&New', accelerator: 'CmdOrCtrl+N', click: action('new') },
      plainText ? { label: 'New Markdown…', click: action('new-markdown') }
        : { label: 'New Plain Text…', click: action('new-text') },
      { label: '&Open…', accelerator: 'CmdOrCtrl+O', click: action('open') },
      { id: 'open-recent', label: 'Open &Recent', submenu: recents.length
        ? [...recents.map((file, index) => ({ label: `&${index + 1} ${file.replaceAll('&', '&&')}`, click: (_item, window) => {
          const target = recordFor(window) || record;
          command(target, 'open-path', { path: grant(target, file) });
        } })), { type: 'separator' }, { id: 'clear-recent', label: '&Clear', click: () => { void store.update({ recentFiles: [] }).then(buildMenu).catch(error => dialog.showErrorBox('Could not clear recent files', error.message)); } }]
        : [{ label: 'No recent files', enabled: false }] },
      separator,
      { label: '&Save', accelerator: 'CmdOrCtrl+S', click: action('save') },
      { label: 'Save &As…', accelerator: 'F12', click: action('save-as') },
      ...(plainText ? [{ id: 'convert-to-markdown', label: 'Convert to Markdown…', click: action('convert-to-markdown') }]
        : [{ id: 'save-embedded-copy', label: 'Save a Copy with Pictures &Embedded…', click: action('save-embedded-copy') }]),
      { id: 'revert', label: 'Revert to Saved…', enabled: !!record?.path, click: action('revert') },
      { id: 'close-window', label: '&Close Window', accelerator: 'CmdOrCtrl+W', click: (_item, window) => enqueueClose(recordFor(window) || record, { replaceLast: true }) },
      separator,
      { label: '&Print…', accelerator: 'CmdOrCtrl+P', click: action('print') },
      separator,
      { label: 'E&xit', accelerator: 'CmdOrCtrl+Shift+Q', click: () => { void requestQuit(); } },
    ] },
    { id: 'edit', label: '&Edit', submenu: [
      { label: '&Undo', accelerator: 'CmdOrCtrl+Z', click: action('undo') },
      { label: '&Redo', accelerator: 'CmdOrCtrl+Y', click: action('redo') },
      separator,
      { role: 'cut', label: 'Cu&t' }, { role: 'copy', label: '&Copy' }, { role: 'paste', label: '&Paste' }, { role: 'selectAll', label: 'Select &All' },
      separator,
      { label: '&Find…', accelerator: 'CmdOrCtrl+F', click: action('find') },
      { label: '&Replace…', accelerator: 'CmdOrCtrl+H', click: action('replace') },
      ...(plainText ? [] : [
        separator,
        { id: 'smart-typography', label: 'Apply Smart T&ypography', click: action('smart-typography') },
        { id: 'smart-typography-typing', label: 'Smart Typography &While Typing', type: 'checkbox', checked: settings.smartTypography !== false, click: action('toggle-smart-typography') },
      ]),
      separator,
      { label: '&Settings…', accelerator: 'CmdOrCtrl+,', click: action('settings') },
    ] },
    { id: 'view', label: '&View', submenu: [
      ...(plainText ? [] : [
        { label: 'Customize Toolbar…', click: action('customize-toolbar') },
        separator,
        { id: 'source', label: 'Markdown &Source', type: 'checkbox', checked: source, accelerator: 'CmdOrCtrl+Shift+M', click: action('source') },
        { id: 'outline', label: '&Outline', type: 'checkbox', checked: state ? active.has('outline') : settings.outlineOpen === true, accelerator: 'CmdOrCtrl+Shift+O', click: action('toggle-outline') },
        separator,
      ]),
      { label: 'Zoom &In', accelerator: 'CmdOrCtrl+Plus', click: action('zoom-in') },
      { label: 'Zoom &Out', accelerator: 'CmdOrCtrl+-', click: action('zoom-out') },
      { label: '&Actual Size', accelerator: 'CmdOrCtrl+0', click: action('zoom-reset') },
    ] },
    // A text file has nothing to format or to insert into.
    ...(plainText ? [] : [
      { id: 'insert', label: '&Insert', submenu: [
        item('link', '&Link…', 'CmdOrCtrl+K'),
        item('image', '&Picture…'),
        { label: '&Table', enabled: !source, submenu: [2, 3, 4, 5].map(columns => ({ label: `&${columns} Columns`, click: run(`table-${columns}`) })) },
        item('rule', '&Horizontal Rule'),
        // The one key these menus do take over: a footnote has no key in the editor.
        { id: 'footnote', label: '&Footnote', accelerator: 'CmdOrCtrl+Alt+F', enabled: !disabled.has('footnote'), click: run('footnote') },
        separator,
        toggle('code-block', '&Code Block', 'CmdOrCtrl+Alt+C'),
        item('math', '&Math Formula'),
        item('mermaid', 'Mermai&d Diagram'),
      ] },
      { id: 'format', label: 'F&ormat', submenu: [
        toggle('bold', '&Bold', 'CmdOrCtrl+B'),
        toggle('italic', '&Italic', 'CmdOrCtrl+I'),
        toggle('underline', '&Underline', 'CmdOrCtrl+U'),
        toggle('strike', '&Strikethrough', 'CmdOrCtrl+Shift+S'),
        toggle('inline-code', 'Inline &Code', 'CmdOrCtrl+E'),
        separator,
        { label: '&Heading', enabled: !source, submenu: [
          toggle('paragraph', '&Normal Paragraph', 'CmdOrCtrl+Alt+0'),
          ...[1, 2, 3, 4, 5, 6].map(level => toggle(`heading-${level}`, `Heading &${level}`, `CmdOrCtrl+Alt+${level}`)),
        ] },
        { label: '&List', enabled: !source, submenu: [
          toggle('bullet', '&Bullet List', 'CmdOrCtrl+Shift+8'),
          toggle('numbered', '&Numbered List', 'CmdOrCtrl+Shift+7'),
          toggle('task', '&Task List', 'CmdOrCtrl+Shift+9'),
          separator,
          item('indent', '&Increase Indent', 'Tab'),
          item('outdent', '&Decrease Indent', 'Shift+Tab'),
        ] },
        toggle('quote', 'Block&quote', 'CmdOrCtrl+Shift+B'),
        separator,
        { label: '&Table', enabled: !source, submenu: [
          item('col-before', 'Add Column &Before'), item('col-after', 'Add Column &After'), item('col-delete', '&Delete Column'),
          separator,
          item('row-before', 'Add Row A&bove'), item('row-after', 'Add Row Be&low'), item('row-delete', 'Delete &Row'),
          separator,
          item('header-row', 'Toggle &Header Row'), item('header-col', 'Toggle Header &Column'),
          separator,
          item('table-delete', 'Delete &Table'),
        ] },
        { label: '&Pictures', enabled: !source, submenu: [
          item('embed-pictures', '&Embed Linked Pictures'),
          item('extract-pictures', '&Move Embedded Pictures to Files'),
        ] },
        item('unlink', '&Remove Link'),
        separator,
        item('clear-format', 'C&lear Formatting'),
      ] },
    ]),
    { id: 'help', label: '&Help', submenu: [
      { id: 'help-guide', label: '&User Guide', accelerator: 'F1', click: action('help-guide') },
      { id: 'help-shortcuts', label: '&Keyboard Shortcuts', click: action('help-shortcuts') },
      { id: 'help-changes', label: 'What’s &New', click: action('help-changes') },
      { id: 'help-licenses', label: '&License Notices', click: action('help-licenses') },
      separator,
      { id: 'about', label: '&About PicoMarQ', click: (_item, window) => { void showAbout(recordFor(window) || record); } },
    ] },
  ]);
}
// Help > About PicoMarQ: the version, the acknowledgment, and the two pages.
async function showAbout(record) {
  try {
    const options = aboutDialog(app.getVersion());
    const icon = nativeImage.createFromPath(path.join(__dirname, '../app.ico'));
    if (!icon.isEmpty()) options.icon = icon;
    const owner = record && !record.window.isDestroyed() ? record.window : null;
    const result = owner ? await dialog.showMessageBox(owner, options) : await dialog.showMessageBox(options);
    const page = aboutLink(result.response);
    if (page) await shell.openExternal(page);
  } catch (error) {
    dialog.showErrorBox('About PicoMarQ', error.message);
  }
}
function buildMenu() {
  Menu.setApplicationMenu(menuFor(focusedRecord()));
  for (const { window } of windows.values()) {
    if (window.isDestroyed()) continue;
    window.setAutoHideMenuBar(false);
    window.setMenuBarVisibility(false);
  }
}

// Change settings and tell every open window.
async function updateSettings(patch) {
  const current = store.get().settings;
  const next = { ...current, ...patch };
  if (patch?.editorFont) next.editorFont = { ...current.editorFont, ...patch.editorFont };
  if (patch?.plainTextFont) next.plainTextFont = { ...current.plainTextFont, ...patch.plainTextFont };
  await store.update({ settings: next });
  const settings = store.get().settings;
  for (const target of windows.values()) if (!target.window.isDestroyed()) target.window.webContents.send('scratch:settings', settings);
  return settings;
}

// A picture on its way into a document: linked or embedded, as Settings >
// Writing > Pictures says, or as the user answers when that says Ask.
// `source` is { file } for a picture file, or { bytes, type, name } for a
// picture that arrived as data (pasted, or dragged from another program).
// Returns { src } for the document, or null when the user cancelled.
async function placePicture(record, source) {
  if (isPlainTextWindow(record)) throw new Error('Pictures go into Markdown documents. This window holds a plain text file.');
  const name = source.file ? path.basename(source.file) : source.name;
  const size = source.file ? (await fs.stat(source.file)).size : source.bytes.length;
  const embed = async () => ({ src: source.file ? await pictures.embedPicture(source.file) : `data:${source.type};base64,${source.bytes.toString('base64')}` });
  const setting = store.get().settings.pictureInsert;
  let choice = setting === 'link' || setting === 'embed' ? setting : 'ask';
  if (!record.path) {
    // A link says where the picture is from the document's folder, and a
    // document that has never been saved has no folder.
    if (choice !== 'embed') {
      const result = await dialog.showMessageBox(record.window, {
        type: 'question', title: 'Add Picture', message: `Embed ${name} in the document?`,
        detail: `${name} is ${pictures.sizeText(size)}.\n\nThis document has not been saved yet, so a picture cannot be linked to it: a link says where the picture is, counted from the document’s folder. Embed puts the picture inside the document.\n\nTo link pictures, choose Cancel and save the document first.`,
        buttons: ['Embed', 'Cancel'], defaultId: 0, cancelId: 1, noLink: true,
      });
      if (result.response !== 0) return null;
    }
    return embed();
  }
  if (choice === 'ask') {
    const result = await dialog.showMessageBox(record.window, {
      type: 'question', title: 'Add Picture', message: `Link to ${name} or embed it?`,
      detail: `${name} is ${pictures.sizeText(size)}.\n\nLink keeps the picture as a file of its own, in the “${pictures.PICTURE_FOLDER}” folder beside the document (or where it is now, if that is already in the document’s folder). The document stays small, and other Markdown programs show the picture.\n\nEmbed puts the picture inside the document. One file holds everything, but it grows by more than the picture’s size, and its Markdown source shows the picture as a long run of letters.`,
      buttons: ['Link', 'Embed', 'Cancel'], defaultId: 0, cancelId: 2, noLink: true,
      checkboxLabel: 'Do this every time (Settings > Writing > Pictures changes it back)', checkboxChecked: false,
    });
    if (result.response === 2) return null;
    choice = result.response === 0 ? 'link' : 'embed';
    if (result.checkboxChecked) await updateSettings({ pictureInsert: choice });
  }
  if (choice === 'embed') return embed();
  return { src: await pictures.linkPicture(record.path, source) };
}

// Files dropped on a window: a picture goes into the document at the place
// it was dropped, any other file opens in a window of its own.
async function handleDroppedFiles(record, files, point) {
  const documents = files.filter(file => !pictures.isPictureFile(file));
  if (documents.length) {
    await enqueueOpen(async () => {
      for (const file of documents) {
        try {
          if (!(await fs.stat(file)).isFile()) throw new Error('It is a folder. Drop the files that are in it.');
          await openDocumentWindow(file);
        } catch (error) { await reportOpenFailure(file, error); }
      }
    });
  }
  for (const file of files.filter(file => pictures.isPictureFile(file))) {
    if (record.window.isDestroyed()) return;
    try {
      const placed = await placePicture(record, { file });
      if (placed) command(record, 'insert-picture', { src: placed.src, ...point });
    } catch (error) { dialog.showErrorBox('Could not add the picture', `${path.basename(file)}: ${error.message}`); return; }
  }
}

async function saveWindowDocument(record, file, { content, expectedContent, force, pictures: linked }, sessionChanges = {}) {
  const key = pathKey(file);
  const owner = [...windows.values()].find(other => other !== record && other.path && pathKey(other.path) === key);
  if (owner || savingPaths.has(key)) throw new Error('That file is already open in another window. Choose a different filename or close that window first.');
  // Save As into another folder: the document's linked pictures are found by
  // where they are from its folder, so from the new folder they would be
  // missing. Offer to copy them to the same places beside the new file.
  const previousPath = record.path;
  const addresses = Array.isArray(linked) ? [...new Set(linked.filter(address => typeof address === 'string' && pictures.addressKind(address) === 'relative'))].slice(0, 5000) : [];
  let bringPictures = false;
  if (previousPath && addresses.length && pathKey(path.dirname(file)) !== pathKey(path.dirname(previousPath))) {
    const many = addresses.length !== 1;
    const result = await dialog.showMessageBox(record.window, {
      type: 'question', title: 'Save As', message: `Bring the linked ${many ? 'pictures' : 'picture'} along?`,
      detail: `This document links to ${many ? `${addresses.length} pictures` : 'a picture'} by where ${many ? 'they are' : 'it is'} from the document’s folder. You are saving to another folder.\n\nCopy Pictures puts ${many ? 'them' : 'it'} in the same place beside the new file, so the new file shows ${many ? 'them' : 'it'} too. Leave Them saves the text only: the new file will show ${many ? 'empty frames' : 'an empty frame'} until the ${many ? 'pictures are' : 'picture is'} there.`,
      buttons: ['Copy Pictures', 'Leave Them', 'Cancel'], defaultId: 0, cancelId: 2, noLink: true,
    });
    if (result.response === 2) return { canceled: true };
    bringPictures = result.response === 0;
  }
  savingPaths.set(key, record);
  try {
    const confirmUtf8 = async detail => {
      const result = await dialog.showMessageBox(record.window, {
        type: 'question', title: 'Save as UTF-8?', message: `Save ${path.basename(file)} in UTF-8?`,
        detail: `${detail} UTF-8 will keep all your characters. To keep the original file as well, choose Cancel and use File > Save As.`,
        buttons: ['Save in UTF-8', 'Cancel'], defaultId: 0, cancelId: 1, noLink: true,
      });
      return result.response === 0;
    };
    const saved = await writeDocument(file, content, expectedContent, force, { confirmUtf8 });
    if (!saved.conflict && !saved.canceled) {
      record.path = file;
      await store.updateDocument({ ...currentDocument(record), ...sessionChanges, path: file, content, diskContent: content, modified: saved.modified });
      refreshDocumentMode(record);
      if (bringPictures) {
        try { saved.pictures = await pictures.copyLinkedPictures(previousPath, file, addresses); }
        catch (error) { saved.pictures = { error: error.message }; }
      }
    }
    return saved;
  } finally { savingPaths.delete(key); }
}

async function convertToMarkdown(record, content) {
  if (!isPlainTextWindow(record)) return null;
  if (typeof content !== 'string') throw new Error('The current document text is unavailable.');
  const view = { sourceMode: false, settingsOpen: false };
  if (!record.path) {
    const draft = currentDocument(record);
    const name = untitledName(false, record.id, draft.name.replace(/\.txt$/i, ''));
    await store.updateDocument({ ...draft, name, content, view });
    refreshDocumentMode(record);
    return { name, path: null, modified: draft.modified };
  }

  const result = await dialog.showSaveDialog(record.window, {
    title: 'Convert to Markdown',
    defaultPath: record.path.replace(/\.txt$/i, '.md'),
    filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }],
    properties: ['showOverwriteConfirmation'],
  });
  if (result.canceled || !result.filePath) return null;
  if (!/\.(md|markdown)$/i.test(result.filePath) || pathKey(result.filePath) === pathKey(record.path)) {
    throw new Error('Choose a separate .md or .markdown file for the converted document.');
  }
  const file = grant(record, result.filePath);
  const name = path.basename(file);
  const saved = await saveWindowDocument(record, file, { content }, { name, view });
  return { name, path: file, modified: saved.modified };
}

function finishCloseReply(record, token, result) {
  if (!record.closeWait || record.closeToken !== token) return;
  const finish = record.closeWait;
  record.closeWait = null;
  clearTimeout(record.closingTimer);
  finish(result);
}
function prepareClose(record, token) {
  return new Promise(resolve => {
    record.closeWait = resolve;
    record.closingTimer = setTimeout(() => {
      finishCloseReply(record, token, null);
      dialog.showErrorBox('The window is staying open', 'The editor has not finished preparing its recovery data. Save the document and try closing again.');
    }, 12000);
    command(record, 'prepare-close', { token });
  });
}
function cancelClose(records, token) {
  for (const record of records) {
    clearTimeout(record.closingTimer);
    record.closeWait = null;
    record.closeToken = null;
    record.commands = record.commands.filter(value => value.token !== token);
    command(record, 'cancel-close', { token });
  }
}
function enqueueClose(record, { replaceLast = false } = {}) {
  if (!record || record.closeQueued || record.closeApproved || quitting) return;
  record.closeQueued = true;
  // Finish each close before deciding whether the next close exits the app
  // or replaces the final document, including when several arrive together.
  closeQueue = closeQueue.catch(console.error).then(() => requestClose(record, { replaceLast }))
    .catch(console.error).finally(() => { record.closeQueued = false; });
}
async function requestClose(record, { replaceLast = false } = {}) {
  await startupReady;
  await openQueue;
  if (record.window.isDestroyed() || record.closeToken || quitting) return;
  // The title-bar close exits and preserves the final session. The explicit
  // Close Window command instead replaces the final document with a blank.
  if (windows.size === 1 && !replaceLast) return requestQuit();
  const token = crypto.randomUUID();
  record.closeToken = token;
  command(record, 'start-close', { token });
  let result;
  try {
    result = await prepareClose(record, token);
    if (!result) { cancelClose([record], token); return; }
    // Show the replacement before closing the original so there is always a
    // live window. A failed replacement leaves the original document open.
    if (replaceLast) await enqueueOpen(async () => {
      // The blank document that takes its place is of the same kind: a text
      // window leaves a text window (through 1.6.1, a Markdown one).
      if (windows.size === 1) await newDocumentWindow({ replacing: record, plainText: isPlainTextWindow(record) });
    });
    // An explicitly closed document is removed from the next startup.
    await store.removeDocuments([record.id]);
    await store.update({ window: geometry(record) });
    await store.flush();
    const closed = new Promise(resolve => record.window.once('closed', resolve));
    record.closeApproved = true;
    record.window.close();
    await closed;
  } catch (error) {
    if (result) await store.updateDocument(result.document, { create: true }).catch(console.error);
    cancelClose([record], token);
    dialog.showErrorBox('Could not close the window', error.message);
  }
}
async function requestQuit() {
  // An immediate close must wait for all restored and requested windows to
  // exist before collecting the session, even if the renderer is still loading.
  await startupReady;
  if (quitting || quitCommitted) return;
  const busy = [...windows.values()].find(record => record.closeToken);
  if (busy) { busy.window.focus(); return; }
  const token = crypto.randomUUID();
  quitting = token;
  await openQueue;
  const records = [...windows.values()];
  for (const record of records) { record.closeToken = token; command(record, 'start-close', { token }); }
  const snapshots = [];
  try {
    for (const record of records) {
      const result = await prepareClose(record, token);
      if (!result) { cancelClose(records, token); quitting = null; return; }
      snapshots.push(result);
    }
    // Discard is deferred until every window agrees to quit. A later Cancel
    // preserves all drafts and windows. Explicit Saves stay saved.
    const documents = snapshots.flatMap(({ document: doc, disposition }) => {
      if (disposition === 'discard') return doc.path ? [{ ...doc, content: doc.diskContent }] : [];
      return doc.path || doc.content ? [doc] : [];
    });
    const activeDocumentId = store.get().activeDocumentId;
    await store.update({ documents, activeDocumentId, settingsOpen: false, ...(records.length ? { window: geometry(focusedRecord() || records[0]) } : {}) });
    await store.flush();
    quitCommitted = true;
    for (const record of records) { record.closeApproved = true; clearTimeout(record.closingTimer); record.window.close(); }
    if (!records.length) app.quit();
  } catch (error) {
    // Keep the pre-Discard snapshots in memory if persisting the final session fails.
    for (const result of snapshots) await store.updateDocument(result.document, { create: true }).catch(console.error);
    cancelClose(records, token);
    quitting = null;
    dialog.showErrorBox('Could not exit', error.message);
  }
}

async function handleInvoke(event, action, args = {}) {
  const record = windows.get(event.sender.id);
  if (!record || event.sender !== record.window.webContents) throw new Error('Invalid window.');
  const window = record.window;
  switch (action) {
    case 'manage_file_associations': {
      if (process.platform !== 'win32' || !app.isPackaged) throw new Error('Open the packaged Windows version of PicoMarQ to manage file associations.');
      await registerFileTypes(process.execPath);
      try { await shell.openExternal(defaultAppsUri); }
      catch { await shell.openExternal('ms-settings:defaultapps'); }
      return;
    }
    case 'get_settings': return store.get().settings;
    case 'update_settings': {
      if (Object.hasOwn(args.patch ?? {}, 'toolbarLayout')) validateToolbar(args.patch.toolbarLayout);
      return updateSettings(args.patch);
    }
    case 'save_toolbar':
    case 'load_toolbar': {
      const applicationDir = app.isPackaged ? path.dirname(process.execPath) : path.resolve(__dirname, '..');
      let directory = path.join(applicationDir, 'Toolbars');
      try { await fs.mkdir(directory,{recursive:true}); } catch { directory=app.getPath('documents'); }
      const filters=[{name:'PicoMarQ toolbar (JSON)',extensions:['json']}];
      if(action === 'save_toolbar') {
        const contents=serializeToolbar(args.items);
        const result=await dialog.showSaveDialog(window,{title:'Save Toolbar',defaultPath:path.join(directory,'My Toolbar.toolbar.json'),filters});
        if(result.canceled||!result.filePath)return null;
        const target=/\.json$/i.test(result.filePath)?result.filePath:result.filePath+'.toolbar.json';
        await atomicWrite(target,contents); return {path:target};
      }
      const result=await dialog.showOpenDialog(window,{title:'Load Toolbar',defaultPath:directory,properties:['openFile'],filters});
      if(result.canceled||!result.filePaths.length)return null;
      const target=result.filePaths[0], stat=await fs.stat(target);
      if(!stat.isFile()||stat.size>65536)throw new Error('Invalid toolbar file size.');
      return parseToolbar(await fs.readFile(target,'utf8'));
    }
    case 'save_theme': {
      // Default to a Themes folder beside the portable executable, not in the
      // profile where session recovery and user documents are kept.
      const applicationDir = app.isPackaged ? path.dirname(process.execPath) : path.resolve(__dirname, '..');
      const themesDir = path.join(applicationDir, 'Themes');
      let defaultDir = themesDir;
      try { await fs.mkdir(themesDir, { recursive: true }); }
      catch { defaultDir = app.getPath('documents'); } // Protected installation directory.
      const snapshot = captureTheme(store.get().settings);
      const result = await dialog.showSaveDialog(window, {
        title: 'Save Theme',
        defaultPath: path.join(defaultDir, 'My Theme.json'),
        filters: [{ name: 'PicoMarQ theme (JSON)', extensions: ['json'] }],
      });
      if (result.canceled || !result.filePath) return null;
      const target = /\.json$/i.test(result.filePath) ? result.filePath : `${result.filePath}.json`;
      // Write safely; a failed write must not corrupt a previously saved theme.
      const temporary = path.join(path.dirname(target), `.${path.basename(target)}.${crypto.randomUUID()}.tmp`);
      try {
        await fs.writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
        await fs.rename(temporary, target);
      } finally { await fs.rm(temporary, { force: true }); }
      return { path: target };
    }
    case 'load_theme': {
      const applicationDir = app.isPackaged ? path.dirname(process.execPath) : path.resolve(__dirname, '..');
      const themesDir = path.join(applicationDir, 'Themes');
      let defaultDir = themesDir;
      try { await fs.mkdir(themesDir, { recursive: true }); }
      catch { defaultDir = app.getPath('documents'); }
      const result = await dialog.showOpenDialog(window, {
        title: 'Load Theme', defaultPath: defaultDir,
        properties: ['openFile'],
        filters: [{ name: 'PicoMarQ theme (JSON)', extensions: ['json'] }],
      });
      if (result.canceled || !result.filePaths?.length) return null;
      const target = result.filePaths[0];
      const stat = await fs.stat(target);
      if (!stat.isFile() || stat.size > 128 * 1024) throw new Error('The theme file is too large or is not a regular file.');
      const parsed = parseTheme(await fs.readFile(target, 'utf8'));
      let families = [];
      if ([parsed.editorFont, parsed.plainTextFont].some(font => font?.baseFontFamily === 'system-font')) {
        try { families = await installedFonts(); } catch (error) { console.warn('Could not check installed fonts:', error.message); }
      }
      const appearance = fallbackFont(parsed, families);
      const next = { ...store.get().settings, ...appearance };
      // One atomic settings update: retain startup behavior and other
      // non-appearance preferences; broadcast to all open editor windows.
      await store.update({ settings: next });
      for (const targetWindow of windows.values()) {
        if (!targetWindow.window.isDestroyed()) targetWindow.window.webContents.send('scratch:settings', next);
      }
      return { path: target, fontFallback: appearance !== parsed };
    }
    case 'restore_default_theme': {
      const result = await dialog.showMessageBox(window, {
        type: 'question', title: 'Restore Default Theme',
        message: 'Restore the default theme?',
        detail: 'Colors for Light and Dark, Typography, and Layout’s page width, text zoom and icon size return to PicoMarQ’s defaults. Light or Dark stays as it is. Documents, Writing and Startup settings, and saved theme files are not changed. To keep the current look, choose Cancel and use Save Theme first.',
        buttons: ['Restore', 'Cancel'], defaultId: 1, cancelId: 1, noLink: true,
      });
      if (result.response !== 0) return null;
      const current = store.get().settings;
      const mode = args.mode === 'dark' || args.mode === 'light' ? args.mode : current.theme?.mode;
      // Same single update and broadcast as Load Theme.
      const next = { ...current, ...defaultAppearance(mode) };
      await store.update({ settings: next });
      for (const targetWindow of windows.values()) {
        if (!targetWindow.window.isDestroyed()) targetWindow.window.webContents.send('scratch:settings', next);
      }
      return { restored: true };
    }
    case 'clear_custom_dictionary': {
      // The words added with Add to Dictionary, in this profile.
      const spelling = window.webContents.session;
      const words = dictionaryWords(await spelling.listWordsInSpellCheckerDictionary());
      if (!words.length) return { removed: 0, empty: true };
      const result = await dialog.showMessageBox(window, clearDictionaryDialog(words));
      if (result.response !== 0) return null;
      let removed = 0;
      for (const word of words) if (spelling.removeWordFromSpellCheckerDictionary(word)) removed += 1;
      // Chromium does not mark the removed words again by itself: have every
      // open document checked again.
      for (const target of windows.values()) command(target, 'recheck-spelling');
      return { removed, kept: words.length - removed };
    }
    case 'get_session': {
      const doc = currentDocument(record);
      return { documents: [doc], activeDocumentId: doc.id, settingsOpen: doc.view?.settingsOpen === true };
    }
    case 'renderer_ready':
      record.ready = true;
      for (const value of record.commands.splice(0)) window.webContents.send('scratch:command', value);
      return;
    case 'save_session': {
      if (record.closeApproved) return;
      await store.updateDocument(validateSnapshot(record, args));
      return;
    }
    case 'new_window': return enqueueOpen(() => newDocumentWindow({plainText:args.plainText===true}));
    case 'open_document_windows': {
      if (!Array.isArray(args.paths) || args.paths.some(file => typeof file !== 'string')) throw new Error('Invalid file list.');
      const files = args.paths.map(file => approvedPath(record, file));
      return enqueueOpen(async () => {
        for (const file of files) {
          try { await openDocumentWindow(file); }
          catch (error) { await reportOpenFailure(file, error); }
        }
      });
    }
    case 'set_title': window.setTitle(args.title || 'PicoMarQ'); return;
    case 'close_window': enqueueClose(record, { replaceLast: true }); return;
    case 'quit': void requestQuit(); return;
    case 'close_prompting': if (record.closeToken === args.token) clearTimeout(record.closingTimer); return;
    case 'close_cancelled': finishCloseReply(record, args.token, null); return;
    case 'close_failed':
      finishCloseReply(record, args.token, null);
      dialog.showErrorBox('Session could not be saved', args.message || 'The editor will stay open so you can save your document.');
      return;
    case 'close_prepared': {
      if (!record.closeWait || record.closeToken !== args.token) return;
      if (!['keep', 'discard'].includes(args.disposition)) throw new Error('Invalid close response.');
      finishCloseReply(record, args.token, { document: validateSnapshot(record, args), disposition: args.disposition });
      return;
    }
    case 'open_dialog': {
      const result = await dialog.showOpenDialog(window, { title: args.title || 'Open Markdown or Text', properties: args.multiple ? ['openFile', 'multiSelections'] : ['openFile'], filters: args.filters || [{ name: 'Markdown and text', extensions: ['md', 'markdown', 'txt'] }, { name: 'All files', extensions: ['*'] }] });
      return result.canceled ? null : args.multiple ? result.filePaths.map(file => grant(record, file)) : grant(record, result.filePaths[0]);
    }
    case 'save_dialog': {
      const result = await dialog.showSaveDialog(window, { title: args.title || 'Save document', defaultPath: args.defaultPath || 'Untitled.md', filters: args.filters || (args.plainText ? [{name:'Plain text',extensions:['txt']},{name:'Markdown',extensions:['md','markdown']}] : [{name:'Markdown',extensions:['md','markdown']},{name:'Plain text',extensions:['txt']}]) });
      return result.canceled ? null : grant(record, result.filePath);
    }
    case 'read_document': return readDocument(approvedPath(record, args.path));
    case 'save_document': return saveWindowDocument(record, approvedPath(record, args.path), args);
    case 'convert_to_markdown': return convertToMarkdown(record, args.content);
    case 'remember_document': {
      const file = approvedPath(record, args.path);
      await store.update({ recentFiles: recentFiles(store.get().recentFiles, file) });
      buildMenu(); return;
    }
    case 'confirm_unsaved': {
      window.show(); window.focus();
      const result = await dialog.showMessageBox(window, { type: 'question', title: 'Save changes?', message: `Save changes to ${args.title || 'Untitled'}?`, buttons: ['Save', 'Discard', 'Cancel'], defaultId: 0, cancelId: 2, noLink: true });
      return ['save', 'discard', 'cancel'][result.response];
    }
    case 'confirm_overwrite': {
      const result = await dialog.showMessageBox(window, { type: 'warning', title: 'File changed outside PicoMarQ', message: 'This file has changed since you opened it.', detail: 'Overwrite replaces the other version with your current document. Save As keeps both versions.', buttons: ['Save As…', 'Overwrite', 'Cancel'], defaultId: 0, cancelId: 2, noLink: true });
      return ['save-as', 'overwrite', 'cancel'][result.response];
    }
    case 'confirm_revert': {
      const result = await dialog.showMessageBox(window, { type: 'question', message: 'Revert to the saved file?', detail: 'Your current edits will be replaced by the file on disk. This clears the document’s undo history.', buttons: ['Revert', 'Cancel'], defaultId: 1, cancelId: 1, noLink: true });
      return result.response === 0;
    }
    case 'installed_fonts': return installedFonts(args.refresh);
    case 'copy_to_clipboard': clipboard.writeText(args.text); return;
    case 'read_clipboard': return clipboard.readText();
    case 'clipboard_action': {
      if (!['cut', 'copy', 'paste', 'selectAll', 'undo', 'redo'].includes(args.action)) throw new Error('Unknown editing command.');
      window.webContents[args.action](); return;
    }
    case 'app_menu': return new Promise((resolve, reject) => {
      // Built now, with what the page says is switched on and out of reach.
      const chosen = ['file', 'edit', 'view', 'insert', 'format', 'help'].includes(args.menu) ? menuFor(record, args.state).getMenuItemById(args.menu) : null;
      if (!chosen) return reject(new Error('Unknown menu.'));
      const menu = chosen.submenu;
      const [width, height] = window.getContentSize();
      const x = Math.max(0, Math.min(width, Math.round(Number(args.x) || 0)));
      const y = Math.max(0, Math.min(height, Math.round(Number(args.y) || 0)));
      menu.popup({ window, x, y, callback: resolve });
    });
    case 'zoom_menu': return new Promise(resolve => {
      // The percentage at the bottom right: a list of sizes. (Through 1.6.1
      // a click there opened Settings.)
      const current = Math.round((Number(store.get().settings.interfaceZoom) || 1) * 100);
      const sizes = [50, 75, 90, 100, 110, 125, 150, 175, 200];
      const menu = Menu.buildFromTemplate([
        ...[...new Set([...sizes, current])].sort((a, b) => a - b).map(size => ({ label: `${size}%`, type: 'radio', checked: size === current, click: () => command(record, 'zoom-set', { value: size / 100 }) })),
        { type: 'separator' },
        { label: 'Zoom &In', accelerator: 'CmdOrCtrl+Plus', registerAccelerator: false, click: () => command(record, 'zoom-in') },
        { label: 'Zoom &Out', accelerator: 'CmdOrCtrl+-', registerAccelerator: false, click: () => command(record, 'zoom-out') },
      ]);
      const [width, height] = window.getContentSize();
      menu.popup({ window, x: Math.max(0, Math.min(width, Math.round(Number(args.x) || 0))), y: Math.max(0, Math.min(height, Math.round(Number(args.y) || 0))), callback: resolve });
    });
    case 'open_url_safe': {
      const url = new URL(args.url);
      if (!['https:', 'http:', 'mailto:'].includes(url.protocol)) throw new Error('Unsupported link.');
      await shell.openExternal(url.toString()); return;
    }
    case 'help_licenses': {
      // Help > License Notices: PicoMarQ's own license and the notices of
      // the software it is built on, which are beside the program.
      const folder = path.join(__dirname, '..');
      const [license, notices] = await Promise.all(['LICENSE', 'THIRD-PARTY-NOTICES.txt'].map(name => fs.readFile(path.join(folder, name), 'utf8')));
      return { license, notices };
    }
    case 'open_linked_document': {
      // Ctrl+click on a link to another document, written by where it is
      // from this one: [the next chapter](chapter2.md). Only Markdown and
      // text files are opened, in a window of their own; nothing is run.
      if (typeof args.href !== 'string') throw new Error('Invalid link.');
      let relative = args.href.split(/[?#]/)[0];
      try { relative = decodeURIComponent(relative); } catch { /* as it is */ }
      if (!relative || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(relative) || /^[\\/]{2}/.test(relative)) throw new Error('This link does not point to a file beside the document.');
      if (!/\.(md|markdown|txt)$/i.test(relative)) throw new Error(`PicoMarQ follows links to web pages, e-mail addresses, and Markdown or text files. ${path.basename(relative)} is another kind of file.`);
      if (!record.path) throw new Error('Save this document first. The link says where the other file is from this one.');
      const file = path.resolve(path.dirname(record.path), relative);
      try {
        if (!(await fs.stat(file)).isFile()) throw new Error('not a file');
      } catch { throw new Error(`${path.basename(file)} is not in ${path.dirname(file)}.`); }
      return enqueueOpen(() => openDocumentWindow(file));
    }
    case 'insert_picture': {
      // Insert > Picture: choose a file, then link or embed it.
      if (isPlainTextWindow(record)) throw new Error('Pictures go into Markdown documents. This window holds a plain text file.');
      const result = await dialog.showOpenDialog(window, {
        title: 'Add Picture', properties: ['openFile'],
        ...(record.path ? { defaultPath: path.dirname(record.path) } : {}),
        filters: [{ name: 'Pictures', extensions: pictures.PICTURE_EXTENSIONS }],
      });
      if (result.canceled || !result.filePaths.length) return null;
      return placePicture(record, { file: result.filePaths[0] });
    }
    case 'place_picture': {
      // A picture that arrived as data: pasted, or dragged out of another program.
      const type = pictures.EXTENSIONS[args.type] ? args.type : null;
      if (!type || typeof args.data !== 'string') throw new Error('This is not a picture PicoMarQ can show (PNG, JPEG, GIF, WebP or SVG).');
      const bytes = Buffer.from(args.data, 'base64');
      if (!bytes.length || bytes.length > pictures.MAX_PICTURE_BYTES) throw new Error('The picture is empty or too large.');
      return placePicture(record, { bytes, type, name: pictures.pastedName(args.name, type) });
    }
    case 'read_pictures': {
      // Format > Embed Linked Pictures: each linked picture as the text that
      // embeds it, or null for one that is not there (or is not a picture).
      if (!Array.isArray(args.sources) || args.sources.length > 5000 || args.sources.some(source => typeof source !== 'string')) throw new Error('Invalid picture list.');
      return Promise.all(args.sources.map(async source => {
        const file = pictures.resolvePicture(record.path, source);
        if (!file) return null;
        try { return await pictures.embedPicture(file); } catch { return null; }
      }));
    }
    case 'extract_pictures': {
      // Format > Move Embedded Pictures to Files: each embedded picture is
      // written into the pictures folder beside the document, and its link
      // address comes back (null for text that is not an embedded picture).
      if (!record.path) throw new Error('Save the document first. Pictures are moved into a folder beside it.');
      if (!Array.isArray(args.pictures) || args.pictures.length > 5000 || args.pictures.some(picture => typeof picture !== 'string')) throw new Error('Invalid picture list.');
      const stem = pictures.safeName(path.basename(record.path).replace(/\.[^.]+$/, ''), 'picture');
      const addresses = [];
      for (const picture of args.pictures) {
        const parsed = pictures.parseEmbedded(picture);
        addresses.push(parsed ? await pictures.linkPicture(record.path, { bytes: parsed.bytes, name: `${stem}-picture.${pictures.EXTENSIONS[parsed.type]}` }) : null);
      }
      return addresses;
    }
    case 'save_copy': {
      // File > Save a Copy with Pictures Embedded: a second file. The window
      // keeps its own document and goes on saving to it.
      if (typeof args.content !== 'string') throw new Error('The current document text is unavailable.');
      const doc = currentDocument(record);
      const base = (record.path ? path.basename(record.path) : doc?.name || 'Untitled').replace(/\.(md|markdown)$/i, '');
      const result = await dialog.showSaveDialog(window, {
        title: 'Save a Copy with Pictures Embedded',
        defaultPath: path.join(record.path ? path.dirname(record.path) : app.getPath('documents'), `${base} (pictures embedded).md`),
        filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }],
      });
      if (result.canceled || !result.filePath) return null;
      const target = /\.(md|markdown)$/i.test(result.filePath) ? result.filePath : `${result.filePath}.md`;
      const key = pathKey(target);
      if (savingPaths.has(key) || [...windows.values()].some(other => other.path && pathKey(other.path) === key)) throw new Error('That file is open in a PicoMarQ window. Choose another name for the copy.');
      await atomicWrite(target, Buffer.from(args.content, 'utf8'));
      return { path: target };
    }
    case 'set_title_bar_theme': nativeTheme.themeSource = args.isDark ? 'dark' : 'light'; return;
    case 'print': return new Promise((resolve, reject) => window.webContents.print({ printBackground: true }, (ok, reason) => ok || /cancel/i.test(reason || '') ? resolve() : reject(new Error(reason))));
    default: throw new Error(`Unsupported command: ${action}`);
  }
}

async function createDocumentWindow(doc, { restored = false } = {}) {
  const state = store.get();
  const displays = screen.getAllDisplays();
  let bounds = restoreBounds(doc.window || state.window, displays);
  if (!restored && windows.size) {
    const previous = focusedRecord()?.window.getNormalBounds();
    if (previous) bounds = restoreBounds({ ...previous, x: previous.x + 30, y: previous.y + 30 }, displays);
  }
  const plainText = isPlainTextDocument(doc);
  const window = new BrowserWindow({ ...bounds, minWidth: 600, minHeight: 400, show: false, backgroundColor: '#ffffff', title: 'PicoMarQ', icon: windowIcon(plainText), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true, defaultEncoding: 'UTF-8' } });
  const record = { window, id: doc.id, path: doc.path, plainText, allowed: new Set(), ready: false, commands: [], contextMenuExtras: null, closeApproved: false, closeToken: null, closeWait: null };
  windows.set(window.webContents.id, record);
  if (doc.path) grant(record, doc.path);
  buildMenu();
  window.webContents.on('context-menu', (_event, params) => {
    const pending = record.contextMenuExtras;
    record.contextMenuExtras = null;
    if (!pending || Date.now() - pending.at > 3000) return;
    Menu.buildFromTemplate(contextMenuTemplate(params, pending.items, {
      command: (action, extra) => command(record, action, extra),
      replaceMisspelling: text => window.webContents.replaceMisspelling(text),
      ignoreAll: word => command(record, 'ignore-spelling', { word }),
      addToDictionary: word => window.webContents.session.addWordToSpellCheckerDictionary(word),
      plainText: isPlainTextWindow(record),
    })).popup({ window, callback: () => {} });
  });
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.alt && !input.control && !input.meta && !input.shift) {
      const menu = { f: 'file', e: 'edit', v: 'view', i: 'insert', o: 'format', h: 'help' }[input.key.toLowerCase()];
      // A text window has no Insert or Format menu.
      if (menu && !((menu === 'insert' || menu === 'format') && isPlainTextWindow(record))) { event.preventDefault(); command(record, `menu-${menu}`); }
      return;
    }
    if (input.alt || (!input.control && !input.meta)) return;
    let action;
    if (input.key.toLowerCase() === 'n' && !input.shift) action = 'new';
    else if (input.key === '+' || input.key === '=' || input.code === 'NumpadAdd') action = 'zoom-in';
    else if (input.key === '-' || input.key === '_' || input.code === 'NumpadSubtract') action = 'zoom-out';
    else if (input.key === '0' && !input.shift) action = 'zoom-reset';
    if (action) { event.preventDefault(); command(record, action); }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => { if (url !== window.webContents.getURL()) event.preventDefault(); });
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  function saveGeometry() {
    clearTimeout(record.geometryTimer);
    record.geometryTimer = setTimeout(() => {
      if (window.isDestroyed() || record.closeApproved || quitting) return;
      const current = currentDocument(record);
      if (current) void store.updateDocument({ ...current, window: geometry(record) }).catch(console.error);
    }, 250);
  }
  for (const event of ['resize', 'move', 'maximize', 'unmaximize']) window.on(event, saveGeometry);
  window.on('focus', () => {
    if (!record.closeApproved && currentDocument(record)) void store.update({ activeDocumentId: record.id }).catch(console.error);
    buildMenu();
  });
  window.on('close', event => {
    if (record.closeApproved) return;
    event.preventDefault();
    enqueueClose(record);
  });
  const webContentsId = window.webContents.id;
  window.on('closed', () => {
    clearTimeout(record.geometryTimer); clearTimeout(record.closingTimer);
    if (record.closeWait) { record.closeWait(null); record.closeWait = null; }
    windows.delete(webContentsId);
    if (windows.size) buildMenu();
  });
  const shown = new Promise(resolve => window.once('ready-to-show', () => {
    if ((restored ? doc.window || state.window : state.window)?.maximized) window.maximize();
    window.show();
    resolve();
  }));
  try {
    if (process.env.SCRATCH_DEV_URL) await window.loadURL(process.env.SCRATCH_DEV_URL);
    else await window.loadURL(pathToFileURL(path.join(__dirname, '../dist/index.html')).toString());
    await shown;
  } catch (error) { record.closeApproved = true; window.destroy(); throw error; }
  return record;
}
// A file that could not be opened. One that is no longer there (moved,
// renamed or deleted since it was last used) is said to be so, in place of
// "ENOENT: no such file or directory", and leaves the Open Recent list.
async function reportOpenFailure(file, error) {
  if (error && error.code === 'ENOENT') {
    const key = pathKey(file);
    const recent = store.get().recentFiles;
    const kept = recent.filter(other => pathKey(other) !== key);
    if (kept.length !== recent.length) {
      await store.update({ recentFiles: kept }).catch(console.error);
      buildMenu();
    }
    dialog.showErrorBox('Could not open the file', `${path.basename(file)} is no longer in ${path.dirname(file)}.\n\nIt may have been moved, renamed or deleted.${kept.length !== recent.length ? ' It has been taken off the Open Recent list.' : ''}`);
    return;
  }
  dialog.showErrorBox('Could not open the file', `${path.basename(file)}: ${error && error.message ? error.message : error}`);
}
function untitledName(plainText, excludeId, preferred) {
  const names = new Set(store.get().documents.filter(doc => !doc.path && doc.id !== excludeId).map(doc => doc.name));
  const extension = plainText ? '.txt' : '';
  let name = preferred || 'Untitled' + extension;
  for (let number = 2; names.has(name); number++) name = `Untitled ${number}${extension}`;
  return name;
}
async function newDocumentWindow({ replacing, plainText = false } = {}) {
  assertOpeningAllowed();
  const name = untitledName(plainText, replacing?.id);
  const doc = { id: crypto.randomUUID(), name, path: null, content: '', diskContent: '', modified: Date.now() / 1000, view: plainText?{sourceMode:true}:{}, ...(replacing ? { window: geometry(replacing) } : {}) };
  await store.updateDocument(doc, { create: true, activate: true });
  try {
    const record = await createDocumentWindow(doc, { restored: !!replacing });
    return record.id;
  } catch (error) {
    await store.removeDocuments([doc.id]);
    throw error;
  }
}
async function openDocumentWindow(file) {
  assertOpeningAllowed();
  file = path.resolve(file);
  const existing = savingPaths.get(pathKey(file)) || [...windows.values()].find(record => record.path && pathKey(record.path) === pathKey(file));
  if (existing) {
    if (existing.window.isMinimized()) existing.window.restore();
    existing.window.show(); existing.window.focus();
  } else {
    // Read first so a failed Open cannot replace a draft or leave an empty window.
    const doc = { ...await readDocument(file), id: crypto.randomUUID(), view: {sourceMode:/\.txt$/i.test(file)} };
    await store.updateDocument(doc, { create: true, activate: true });
    await createDocumentWindow(doc);
  }
  await store.update({ recentFiles: recentFiles(store.get().recentFiles, file) });
  buildMenu();
}
// The files named on the command line: what Explorer passes for a double
// click or Open with. Through 1.6.1 only .md, .markdown and .txt names were
// taken, so Open with on notes.mdown gave a blank window. Now any file that
// exists is opened (as Markdown unless it is named .txt; a file that is not
// text is refused when it is read). The program itself comes first and is
// skipped, and switches are not files. Run from source, the program is
// followed by the application (its folder, or its main script), which is
// not a document either.
function launchPaths(argv, directory = process.cwd()) {
  const named = argv.slice(1).filter(arg => typeof arg === 'string' && arg && !arg.startsWith('-'));
  if (!app.isPackaged && named.length && !/\.(md|markdown|txt)$/i.test(named[0])) named.shift();
  return named
    .map(file => path.resolve(directory, file))
    .filter(file => {
      if (/\.(md|markdown|txt)$/i.test(file)) return true;
      try { return fsSync.statSync(file).isFile(); } catch { return false; }
    });
}
function handleLaunch(files) {
  if (!initialized) { pendingLaunches.push(...files); return; }
  void enqueueOpen(async () => {
    if (!files.length) { const record = focusedRecord(); if (record) { record.window.restore(); record.window.show(); record.window.focus(); } else await newDocumentWindow(); }
    for (const file of files) {
      try { await openDocumentWindow(file); }
      catch (error) { await reportOpenFailure(file, error); }
    }
  });
}

const haveLock = process.env.SCRATCH_TEST_MODE === '1' || app.requestSingleInstanceLock();
if (!haveLock) app.quit();
else {
  pendingLaunches.push(...launchPaths(process.argv));
  app.on('second-instance', (_event, argv, directory) => handleLaunch(launchPaths(argv, directory)));
  app.on('open-file', (event, file) => { event.preventDefault(); handleLaunch([file]); });
  app.on('before-quit', event => {
    if (quitCommitted || !windows.size) return;
    event.preventDefault();
    void requestQuit();
  });
  ipcMain.handle('scratch:invoke', handleInvoke);
  // Files dropped on a window. The paths come from the preload script, which
  // reads them off the drop itself: the page cannot name files of its own.
  ipcMain.on('scratch:dropped', (event, dropped) => {
    const record = windows.get(event.sender.id);
    if (!record || record.closeToken || quitting) return;
    const files = (Array.isArray(dropped?.paths) ? dropped.paths : []).filter(file => typeof file === 'string' && path.isAbsolute(file)).slice(0, 50);
    const point = { x: Number(dropped?.x) || 0, y: Number(dropped?.y) || 0 };
    if (files.length) void handleDroppedFiles(record, files, point).catch(error => dialog.showErrorBox('Could not open what was dropped', error.message));
  });
  ipcMain.on('scratch:context-menu', (event, extras) => {
    event.returnValue = true;
    const record = windows.get(event.sender.id);
    if (record) record.contextMenuExtras = { items: sanitizeExtras(extras), at: Date.now() };
  });
  startupReady = app.whenReady().then(async () => {
    if (process.platform === 'win32' && app.isPackaged && process.env.SCRATCH_TEST_MODE !== '1') {
      void registerFileTypes(process.execPath).catch(error => console.warn('File associations:', error.message));
    }
    // US English spelling, whatever language Windows is set to.
    try { session.defaultSession.setSpellCheckerLanguages(['en-US']); }
    catch (error) { console.warn('Could not set the spelling language:', error.message); }
    // No file is fetched from another computer's shared folder, except from
    // the computer an open document is on or PicoMarQ itself runs from (see
    // shared-folders.cjs). The page already leaves such pictures out; this
    // holds whatever the page asks for.
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
      // Every request of the window comes through here, its own files too:
      // whatever happens, it must get an answer.
      let cancel = false;
      try {
        cancel = refusesRequest(details.url, [__dirname, ...[...windows.values()].map(record => record.path)]);
        if (cancel) refusedRequests.push(details.url);
        if (refusedRequests.length > 20) refusedRequests.shift();
      } catch (error) { console.warn('Could not check a request:', error.message); }
      callback({ cancel });
    });
    const state = await store.load();
    const restore = await shouldRestoreSession(state, async count => {
      const result = await dialog.showMessageBox({
        type: 'question', title: 'Recover Unsaved Work',
        message: `PicoMarQ found unsaved work in ${count === 1 ? 'a document' : `${count} documents`} from the previous session.`,
        detail: 'Restore Session reopens the previous documents with their unsaved edits. Start New Session discards those recovered edits. Your saved files and preferences are kept.',
        buttons: ['Restore Session', 'Start New Session'], defaultId: 0, cancelId: 0, noLink: true,
      });
      return result.response === 0;
    });
    if (!restore) await store.update({ documents: [], activeDocumentId: null, settingsOpen: false });
    // Each document in an existing v1 profile becomes a window, preserving drafts.
    for (const doc of restore ? state.documents : []) {
      const restored = { ...doc, view: { ...doc.view, settingsOpen: doc.view?.settingsOpen ?? (doc.id === state.activeDocumentId && state.settingsOpen) } };
      await store.updateDocument(restored);
      await createDocumentWindow(restored, { restored: true });
    }
    const requested = pendingLaunches.splice(0);
    for (const file of requested) {
      try { await openDocumentWindow(file); }
      catch (error) { await reportOpenFailure(file, error); }
    }
    if (!windows.size) await newDocumentWindow();
    else {
      const wanted = requested.length ? store.get().activeDocumentId : restore ? state.activeDocumentId : null;
      const record = [...windows.values()].find(record => record.id === wanted) || focusedRecord();
      record?.window.focus();
    }
    initialized = true;
    if (pendingLaunches.length) handleLaunch(pendingLaunches.splice(0));
  }).catch(error => { dialog.showErrorBox('PicoMarQ could not start', error.stack || error.message); app.exit(1); });
  app.on('window-all-closed', () => { if (initialized || quitCommitted) app.quit(); });
}
