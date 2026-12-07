const fs = require('node:fs/promises');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);

async function buildFileAssociations(outputDirectory) {
  const source = path.resolve(__dirname, '../windows-integration');
  const output = path.join(outputDirectory, 'PicoMarQ.Registration.exe');
  let compiler = process.env.PICOMARQ_CSC;
  if (!compiler) {
    compiler = 'mcs';
    if (process.platform === 'win32') {
      const framework = path.join(process.env.SystemRoot, 'Microsoft.NET');
      compiler = path.join(framework, 'Framework64', 'v4.0.30319', 'csc.exe');
      try { await fs.access(compiler); }
      catch { compiler = path.join(framework, 'Framework', 'v4.0.30319', 'csc.exe'); }
    }
  }
  await fs.mkdir(outputDirectory, { recursive: true });
  await exec(compiler, ['-nologo', '-target:exe', '-platform:anycpu', '-optimize+', '-out:' + output, 'FileTypes.cs', 'Register.cs'], { cwd: source, windowsHide: true });
}
module.exports = { buildFileAssociations };
