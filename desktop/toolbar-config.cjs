const layouts = require('./toolbar-layouts.json');
const allowed = new Set([...layouts.commands, 'separator', 'space']);
function validateToolbar(items) {
  if (!Array.isArray(items) || items.length > 128) throw new Error('Invalid toolbar layout.');
  const seen = new Set();
  for (const id of items) {
    if (typeof id !== 'string' || !allowed.has(id)) throw new Error('Unknown toolbar command.');
    if (id !== 'separator' && id !== 'space') {
      if (seen.has(id)) throw new Error('Duplicate toolbar command.');
      seen.add(id);
    }
  }
  return [...items];
}
function parseToolbar(text) {
  const value = JSON.parse(text);
  if (!value || value.format !== 'PicoMarQ-toolbar' || value.version !== 1) throw new Error('Not a PicoMarQ toolbar file (version 1).');
  return validateToolbar(value.items);
}
function serializeToolbar(items) { return JSON.stringify({format:'PicoMarQ-toolbar',version:1,items:validateToolbar(items)},null,2)+'\n'; }
module.exports = {validateToolbar,parseToolbar,serializeToolbar};
