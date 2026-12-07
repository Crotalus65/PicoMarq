// Pictures in a Markdown document: linked or embedded.
//
// A linked picture is a file of its own. The document holds only where the
// file is, counted from the document's folder: ![](pictures/photo.png). The
// document stays small, and every Markdown program shows the picture. An
// embedded picture is inside the document, written out as letters and
// digits: one file holds everything, but it grows by a third more than the
// picture's size, and its Markdown source is hard to read.
//
// Through 1.6.1 every picture was embedded. This file holds the parts that
// need no window: where a linked picture goes, how its address is written,
// and reading a picture back in to embed it.
const path = require('node:path');
const fs = require('node:fs/promises');
const { fileURLToPath } = require('node:url');
const { shareHostOf, shareHostOfPath } = require('./shared-folders.cjs');

/** The folder, beside the document, that linked pictures are copied into. */
const PICTURE_FOLDER = 'pictures';
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' };
const PICTURE_EXTENSIONS = Object.keys(TYPES);
// A picture that arrives as data (pasted, or moved out of a document).
const MAX_PICTURE_BYTES = 64 * 1024 * 1024;

/** The kind of picture a file name stands for ("image/png"), or null for a file that is not a picture. */
function pictureType(file) {
  return TYPES[path.extname(String(file)).slice(1).toLowerCase()] || null;
}
function isPictureFile(file) { return pictureType(file) !== null; }

/** "1.4 MB", "320 KB", "512 bytes". */
function sizeText(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}`;
}

/** Whether `file` is in `directory` or in a folder under it. */
function isInside(directory, file) {
  const relative = path.relative(directory, file);
  return !!relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

// One part of an address. Markdown ends an address at a space or a closing
// parenthesis, so those and everything else outside letters, digits and
// - _ . ~ are written as %XX. (A picture named "my photo.png" linked with its
// space is not a picture to any Markdown program.)
function encodePart(part) {
  return encodeURIComponent(part).replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** The address written into the document for a picture file: by where it is from the document's folder. */
function linkAddress(documentDirectory, file) {
  return path.relative(documentDirectory, file).split(path.sep).map(encodePart).join('/');
}

/** A file name without the characters Windows does not allow in one. */
function safeName(name, fallback = 'picture') {
  const cleaned = String(name || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80);
  return cleaned || fallback;
}

/** The name for a picture that arrived without one of its own (a screenshot pasted from the clipboard). */
function pastedName(name, type, now = new Date()) {
  const extension = EXTENSIONS[type];
  const given = safeName(name, '');
  // Chromium calls every pasted bitmap "image.png".
  if (given && !/^image\.[a-z]+$/i.test(given)) return pictureType(given) === type ? given : `${given.replace(/\.[A-Za-z0-9]+$/, '')}.${extension}`;
  const two = number => String(number).padStart(2, '0');
  return `picture-${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.${extension}`;
}

/**
 * Put a picture into a folder under a name that is free: photo.png, or
 * photo-2.png when another picture already has that name. A file that
 * already holds the same picture is used as it is, so adding one picture
 * twice does not make two files.
 */
async function storePicture(folder, name, bytes) {
  await fs.mkdir(folder, { recursive: true });
  const extension = path.extname(name);
  const stem = path.basename(name, extension);
  for (let number = 1; number < 10000; number++) {
    const candidate = path.join(folder, number === 1 ? `${stem}${extension}` : `${stem}-${number}${extension}`);
    let existing;
    try { existing = await fs.readFile(candidate); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (existing === undefined) {
      try { await fs.writeFile(candidate, bytes, { flag: 'wx' }); return candidate; }
      catch (error) { if (error.code !== 'EEXIST') throw error; continue; }
    }
    if (existing.equals(bytes)) return candidate;
  }
  throw new Error(`There are too many pictures named ${name} in ${folder}.`);
}

/**
 * Link a picture to the document at `documentPath` and return the address to
 * write. A picture that is already in the document's folder (or in a folder
 * under it) is linked where it is. Any other picture is copied into the
 * "pictures" folder beside the document, so that the document and its
 * pictures can be moved or sent together.
 *
 * `source` is { file } for a picture file, or { bytes, name } for a picture
 * that arrived as data.
 */
async function linkPicture(documentPath, source) {
  const directory = path.dirname(documentPath);
  if (source.file) {
    const file = path.resolve(source.file);
    if (isInside(directory, file)) return linkAddress(directory, file);
    return linkAddress(directory, await storePicture(path.join(directory, PICTURE_FOLDER), safeName(path.basename(file)), await fs.readFile(file)));
  }
  return linkAddress(directory, await storePicture(path.join(directory, PICTURE_FOLDER), safeName(source.name), source.bytes));
}

/** A picture file as the text that embeds it in a document. */
async function embedPicture(file) {
  const type = pictureType(file);
  if (!type) throw new Error('This is not a picture PicoMarQ can show (PNG, JPEG, GIF, WebP or SVG).');
  return `data:${type};base64,${(await fs.readFile(file)).toString('base64')}`;
}

/** An embedded picture taken apart: its kind and its bytes, or null when the text is not one. */
function parseEmbedded(address) {
  const match = /^data:(image\/(?:png|jpeg|gif|webp|svg\+xml));base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(address));
  if (!match) return null;
  const bytes = Buffer.from(match[2], 'base64');
  return bytes.length && bytes.length <= MAX_PICTURE_BYTES ? { type: match[1].toLowerCase(), bytes } : null;
}

/** What kind of address a picture has. */
function addressKind(address) {
  const text = String(address || '').trim();
  if (!text) return 'none';
  if (/^data:/i.test(text)) return 'embedded';
  if (/^https?:/i.test(text)) return 'web';
  if (/^file:/i.test(text) || /^[A-Za-z]:[\\/]/.test(text) || /^[\\/]/.test(text)) return 'absolute';
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(text)) return 'other';
  return 'relative';
}

/**
 * The file a picture's address points to, or null: for an embedded picture,
 * one on the web, a relative address in a document that has no folder yet, a
 * file that is not a picture, and a file on another computer's shared folder
 * (see shared-folders.cjs) unless the document itself is there.
 */
function resolvePicture(documentPath, address) {
  const kind = addressKind(address);
  let file = null;
  const text = String(address || '').trim();
  try {
    if (kind === 'relative') {
      if (!documentPath) return null;
      const parts = text.split(/[?#]/)[0].split('/').map(part => { try { return decodeURIComponent(part); } catch { return part; } });
      file = path.resolve(path.dirname(documentPath), ...parts);
    } else if (kind === 'absolute') {
      file = /^file:/i.test(text) ? fileURLToPath(text) : path.resolve(text);
    }
  } catch { return null; }
  if (!file || !isPictureFile(file)) return null;
  // Another computer's shared folder, named by the address or by the path it
  // comes to: only the computer the document itself is on is asked for files.
  const host = (/^file:/i.test(text) ? shareHostOf(text) : null) ?? shareHostOfPath(file);
  if (host !== null && host !== (documentPath ? shareHostOfPath(documentPath) : null)) return null;
  return file;
}

/**
 * Bring a document's linked pictures along to a new folder (Save As). Each
 * address that points into the old folder is copied to the same place under
 * the new one. A picture that is already there is left as it is. Returns how
 * many were copied, were already there, were missing, and are linked from
 * outside the document's folder (those stay where they are; the new file
 * points to wherever the same address leads from its own folder).
 */
async function copyLinkedPictures(oldDocumentPath, newDocumentPath, addresses) {
  const from = path.dirname(oldDocumentPath);
  const to = path.dirname(newDocumentPath);
  const result = { copied: 0, present: 0, missing: 0, outside: 0 };
  const seen = new Set();
  for (const address of addresses) {
    if (addressKind(address) !== 'relative') continue;
    const source = resolvePicture(oldDocumentPath, address);
    if (!source || seen.has(source)) continue;
    seen.add(source);
    if (!isInside(from, source)) { result.outside++; continue; }
    const target = path.join(to, path.relative(from, source));
    try {
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.copyFile(source, target, require('node:fs').constants.COPYFILE_EXCL);
      result.copied++;
    } catch (error) {
      if (error.code === 'EEXIST') result.present++;
      else if (error.code === 'ENOENT') result.missing++;
      else throw error;
    }
  }
  return result;
}

module.exports = {
  PICTURE_FOLDER, PICTURE_EXTENSIONS, EXTENSIONS, MAX_PICTURE_BYTES,
  pictureType, isPictureFile, sizeText, isInside, linkAddress, safeName, pastedName,
  storePicture, linkPicture, embedPicture, parseEmbedded, addressKind, resolvePicture, copyLinkedPictures,
};
