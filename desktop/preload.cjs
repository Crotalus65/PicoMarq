const { contextBridge, ipcRenderer, webUtils } = require('electron');

// Files dropped on the window: a document opens, a picture goes into the
// text. The paths are read here, off the drop itself, and sent to the main
// process directly; the page has no way to name a file of its own choosing.
const carriesFiles = event => !!event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files');
window.addEventListener('dragover', event => {
  // Without this the window refuses the drop.
  if (carriesFiles(event)) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }
}, true);
window.addEventListener('drop', event => {
  if (!event.isTrusted || !carriesFiles(event)) return;
  const paths = [];
  for (const file of Array.from(event.dataTransfer.files || [])) {
    try { const filePath = webUtils.getPathForFile(file); if (filePath) paths.push(filePath); } catch { /* not a file on disk */ }
  }
  // A picture dragged out of another program has no file: the editor takes it.
  if (!paths.length) return;
  event.preventDefault();
  event.stopPropagation();
  ipcRenderer.send('scratch:dropped', { paths, x: event.clientX, y: event.clientY });
}, true);
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  invoke: (command, args = {}) => ipcRenderer.invoke('scratch:invoke', command, args),
  // Synchronous on purpose: the items must be stored before the browser's own
  // context-menu request, sent right after this DOM handler returns.
  contextMenu: (extras) => { ipcRenderer.sendSync('scratch:context-menu', extras); },
  onCommand: (callback) => {
    const handler = (_event, command) => callback(command);
    ipcRenderer.on('scratch:command', handler);
    return () => ipcRenderer.removeListener('scratch:command', handler);
  },
  onSettingsChanged: (callback) => {
    const handler = (_event, settings) => callback(settings);
    ipcRenderer.on('scratch:settings', handler);
    return () => ipcRenderer.removeListener('scratch:settings', handler);
  },
});
