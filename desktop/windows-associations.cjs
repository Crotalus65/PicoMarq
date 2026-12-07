const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const exec = promisify(execFile);
const defaultAppsUri = 'ms-settings:defaultapps?registeredAppUser=PicoMarq';
let pending;

function registerFileTypes(editor) {
  if (!pending) {
    const utility = path.join(__dirname, 'windows', 'PicoMarQ.Registration.exe');
    pending = exec(utility, [editor], { windowsHide: true, timeout: 20000 })
      .catch(error => { throw new Error(error.stderr?.trim() || 'Windows could not register the PicoMarQ file types.'); })
      .finally(() => { pending = undefined; });
  }
  return pending;
}

module.exports = { registerFileTypes, defaultAppsUri };
