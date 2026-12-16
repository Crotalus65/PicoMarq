const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { recentFiles } = require('./recent.cjs');
const { decodePlainText, encodePlainText, NeedsUnicodeEncoding } = require('./plain-text.cjs');
const { validateToolbar }=require('./toolbar-config.cjs');
const { presets } = require('./toolbar-layouts.json');

const viewKeys = ['panels', 'sourceMode', 'selection', 'sourceSelection', 'scrollTop', 'sourceScrollTop', 'sourceScrollLeft', 'settingsOpen'];
const windowKeys = ['x', 'y', 'width', 'height', 'maximized'];
const pick = (value, keys) => Object.fromEntries(keys.filter(key => value?.[key] !== undefined).map(key => [key, value[key]]));

function workspaceState(value) {
  const seen = new Set();
  const candidates = Array.isArray(value.documents) ? value.documents : value.document ? [value.document] : [];
  const documents = candidates.filter(doc => doc && typeof doc.content === 'string').map(doc => ({
    ...doc,
    id: typeof doc.id === 'string' ? doc.id : crypto.randomUUID(),
    path: typeof doc.path === 'string' ? doc.path : null,
    diskContent: typeof doc.diskContent === 'string' ? doc.diskContent : '',
    view: pick(doc.view, viewKeys),
    ...(doc.window ? { window: pick(doc.window, windowKeys) } : {}),
  })).filter(doc => {
    if (seen.has(doc.id)) return false;
    seen.add(doc.id);
    return true;
  });
  const activeDocumentId = documents.some(doc => doc.id === value.activeDocumentId) ? value.activeDocumentId : documents.at(-1)?.id ?? null;
  return { documents, activeDocumentId, settingsOpen: value.settingsOpen ?? value.document?.view?.settingsOpen ?? false };
}

async function atomicWrite(file, contents) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${crypto.randomUUID()}.tmp`);
  try {
    await fs.writeFile(temporary, contents);
    await fs.rename(temporary, file);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

function createStore(directory) {
  const statePath = path.join(directory, 'session.json');
  const backupPath = path.join(directory, 'session-backup.json');
  let state = { version: 1, settings: { theme: { mode: 'system' }, editorWidth: 'full', toolbarDefaultsVersion: 2 }, documents: [], activeDocumentId: null, settingsOpen: false, window: null, recentFiles: [] };
  let queue = Promise.resolve();
  async function load() {
    for (const candidate of [statePath, backupPath]) {
      try {
        const parsed = JSON.parse(await fs.readFile(candidate, 'utf8'));
        if (parsed.version !== 1 || !parsed.settings || typeof parsed.settings !== 'object' || Array.isArray(parsed.settings)) continue;
        const { document: _legacy, ...current } = parsed;
        state = { ...state, ...current, ...workspaceState(parsed) };
        state.settings = { ...state.settings, editorWidth: state.settings.editorWidth === 'custom' ? 'custom' : 'full' };
        if (state.settings.toolbarLayout!==undefined) {
          try { state.settings.toolbarLayout=validateToolbar(state.settings.toolbarLayout); } catch { delete state.settings.toolbarLayout; }
        }
        // Up to 1.5.1, applying Reset explicitly saved the built-in Prose layout.
        // Migrate it once, so selecting Prose deliberately in 1.6 still persists.
        if (state.settings.toolbarDefaultsVersion === undefined) {
          if (JSON.stringify(state.settings.toolbarLayout) === JSON.stringify(presets.Prose)) delete state.settings.toolbarLayout;
          state.settings.toolbarDefaultsVersion = 2;
        }
        if (state.window) state.window = pick(state.window, windowKeys);
        state.recentFiles = recentFiles(parsed.recentFiles ?? state.documents.map(doc => doc.path).reverse());
        break;
      } catch (error) {
        if (error.code !== 'ENOENT') console.error('Could not read session:', error.message);
      }
    }
    return get();
  }
  function update(patch) {
    if ('documents' in patch || 'document' in patch) {
      const { document: _legacy, ...current } = patch;
      patch = { ...current, ...workspaceState(patch) };
    }
    state = { ...state, ...patch };
    const snapshot = JSON.stringify(state, null, 2);
    const write = queue.catch(() => {}).then(async () => {
      await atomicWrite(statePath, snapshot);
      await atomicWrite(backupPath, snapshot);
    });
    queue = write;
    return write;
  }
  // Callers get their own copy of the state, but document text is immutable and
  // can be shared instead of being deep-copied on every menu rebuild or
  // settings change (each copy of a large session costs tens of milliseconds).
  function cloneDocument(doc) {
    return { ...structuredClone({ ...doc, content: '', diskContent: '' }), content: doc.content, diskContent: doc.diskContent };
  }
  function get() {
    return { ...structuredClone({ ...state, documents: [] }), documents: state.documents.map(cloneDocument) };
  }
  // Merge against the current in-memory state before queueing the disk write.
  // A renderer owns one document, never the complete list of other windows.
  function updateDocument(document, { create = false, activate = false } = {}) {
    const index = state.documents.findIndex(doc => doc.id === document.id);
    if (index < 0 && !create) throw new Error('This document is no longer open.');
    const documents = [...state.documents];
    if (index < 0) documents.push(document); else documents[index] = document;
    return update({ documents, activeDocumentId: activate ? document.id : state.activeDocumentId, settingsOpen: false });
  }
  function removeDocuments(ids) {
    const removed = new Set(ids);
    const documents = state.documents.filter(doc => !removed.has(doc.id));
    return update({ documents, activeDocumentId: removed.has(state.activeDocumentId) ? documents.at(-1)?.id ?? null : state.activeDocumentId, settingsOpen: false });
  }
  return { load, update, updateDocument, removeDocuments, get, flush: () => queue };
}

// Every document is read the same way, Markdown as well as plain text (through
// 1.6.1 only .txt was): UTF-8, UTF-16 in either byte order or Windows-1252 is
// recognized, the line endings are noted, and a file that is not text at all
// (a Word document chosen through All files, a picture) is refused instead
// of being shown as symbols that a Save would then write over the original.
function decodeDocument(_file, bytes) {
  return decodePlainText(bytes);
}
async function readDocument(file) {
  const {content} = decodeDocument(file, await fs.readFile(file));
  const stat = await fs.stat(file);
  return { path: file, content, modified: stat.mtimeMs / 1000, diskContent: content };
}

async function writeDocument(file, content, expectedContent, force = false, { confirmUtf8, useUtf8 = false } = {}) {
  // The file as it is on disk gives the encoding and line endings to keep.
  let previous;
  let bytes;
  try { bytes = await fs.readFile(file); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    if (!force && expectedContent !== undefined) return { conflict: true, missing: true };
  }
  if (bytes) {
    // A file that is not text (or whose encoding is not recognized) is never
    // written over: this throws, whatever kind of save it is.
    previous = decodeDocument(file, bytes);
    if (!force && expectedContent !== undefined && previous.content !== expectedContent) return { conflict: true };
  }
  let output;
  try {
    output = encodePlainText(content, previous, useUtf8);
  } catch (error) {
    if (!(error instanceof NeedsUnicodeEncoding) || !confirmUtf8) throw error;
    if (!await confirmUtf8(error.message)) return { canceled: true };
    // Another application may have edited or removed the file while the dialog was open.
    return writeDocument(file, content, previous.content, false, { useUtf8: true });
  }
  await atomicWrite(file, output);
  return { ...await readDocument(file), conflict: false };
}

function restoreBounds(saved, displays) {
  if (!saved || !Number.isFinite(saved.width) || !Number.isFinite(saved.height) || !Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return { width: 1080, height: 760 };
  const display = displays.find(({ workArea: a }) => saved.x < a.x + a.width && saved.x + saved.width > a.x && saved.y < a.y + a.height && saved.y + saved.height > a.y) || displays[0];
  if (!display) return { width: 1080, height: 760 };
  const a = display.workArea;
  const width = Math.min(Math.max(600, saved.width), a.width);
  const height = Math.min(Math.max(400, saved.height), a.height);
  return { width, height, x: Math.max(a.x, Math.min(saved.x, a.x + a.width - width)), y: Math.max(a.y, Math.min(saved.y, a.y + a.height - height)) };
}

module.exports = { atomicWrite, createStore, readDocument, writeDocument, restoreBounds };
