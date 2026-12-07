// Derive the blue window icon from the shipped M-and-arrow raster at each size.
// The paper is white. The green channel spans 1 (burgundy ink) to 255 (paper),
// so it gives the ink coverage even on antialiased edges. Preserve the alpha.
const fs = require('node:fs/promises');
const path = require('node:path');
const { PNG } = require('pngjs');

async function buildPlainTextIcon(root) {
  const original = await fs.readFile(path.join(root, 'app.ico'));
  const count = original.readUInt16LE(4);
  const directory = Buffer.from(original.subarray(0, 6 + count * 16));
  const output = [directory];
  const blue = [0x28, 0x57, 0x79];
  const destination = path.join(root, 'desktop', 'icons');
  await fs.mkdir(destination, { recursive: true });
  let offset = directory.length;
  for (let i = 0; i < count; i++) {
    const entry = 6 + i * 16;
    const size = directory[entry] || 256;
    const start = original.readUInt32LE(entry + 12);
    const image = PNG.sync.read(original.subarray(start, start + original.readUInt32LE(entry + 8)));
    for (let p = 0; p < image.data.length; p += 4) {
      if (!image.data[p + 3]) continue;
      const coverage = Math.min(1, (255 - image.data[p + 1]) / 254);
      for (let c = 0; c < 3; c++) image.data[p + c] = Math.round(255 + (blue[c] - 255) * coverage);
    }
    const frame = PNG.sync.write(image);
    directory.writeUInt32LE(frame.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    output.push(frame);
    offset += frame.length;
    if (size === 256) await fs.writeFile(path.join(destination, 'text-window.png'), frame);
  }
  await fs.writeFile(path.join(destination, 'text-window.ico'), Buffer.concat(output));
}
module.exports = { buildPlainTextIcon };
if (require.main === module) buildPlainTextIcon(path.resolve(__dirname, '..')).catch(error => { console.error(error); process.exitCode = 1; });
