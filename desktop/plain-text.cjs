const { isUtf8 } = require('node:buffer');

const marks = {
  'utf-8': Buffer.from([0xef, 0xbb, 0xbf]),
  'utf-16le': Buffer.from([0xff, 0xfe]),
  'utf-16be': Buffer.from([0xfe, 0xff]),
};
const western = 'windows-1252';
const westernDecoder = new TextDecoder(western);
const byteValues = Uint8Array.from({ length: 256 }, (_, index) => index);
const westernBytes = new Map(Array.from(westernDecoder.decode(byteValues), (ch, byte) => [ch, byte]));
// Tabs, ordinary line separators, DOS end-of-file and ANSI escape are valid in old text.
const nonTextControls = /[\x00-\x08\x0e-\x19\x1c-\x1f\x7f-\x9f]/;

class NeedsUnicodeEncoding extends Error {}

function unmarkedUtf16(bytes) {
  const pairs = bytes.length / 2;
  if (!Number.isInteger(pairs) || !pairs) return null;
  let little = 0;
  let big = 0;
  for (let i = 0; i < bytes.length; i += 2) {
    if (bytes[i] === 0 && bytes[i + 1] === 0) return null;
    if (bytes[i + 1] === 0) little++;
    if (bytes[i] === 0) big++;
  }
  // Western text has many U+00xx characters. Require a consistent high-byte
  // position. In a sample shorter than four characters every pair must agree.
  const minimum = pairs < 4 ? pairs : Math.max(3, Math.ceil(pairs / 3));
  if (little >= minimum && little >= 8 * big) return 'utf-16le';
  if (big >= minimum && big >= 8 * little) return 'utf-16be';
  return null;
}

function detectFormat(bytes) {
  if (bytes.length >= 4) {
    const prefix = bytes.readUInt32BE(0);
    if (prefix === 0xfffe0000 || prefix === 0x0000feff) {
      throw new Error('This file is marked as UTF-32. Save a copy as UTF-8 or UTF-16 to open it in PicoMarQ.');
    }
  }
  for (const [encoding, mark] of Object.entries(marks)) {
    if (bytes.subarray(0, mark.length).equals(mark)) return { encoding, bomSize: mark.length };
  }
  if (bytes.includes(0)) {
    const encoding = unmarkedUtf16(bytes);
    if (!encoding) throw new Error('This file contains null bytes and could not be recognized as plain text.');
    return { encoding, bomSize: 0 };
  }
  return { encoding: isUtf8(bytes) ? 'utf-8' : western, bomSize: 0 };
}

function decodeRaw(bytes) {
  const { encoding, bomSize } = detectFormat(bytes);
  let raw;
  try {
    // Strip exactly one signature ourselves. A second U+FEFF belongs to the text.
    const decoder = encoding === western ? westernDecoder : new TextDecoder(encoding, { fatal: true, ignoreBOM: true });
    raw = decoder.decode(bytes.subarray(bomSize));
  } catch {
    throw new Error(`This file contains an invalid ${encoding.toUpperCase()} byte sequence.`);
  }
  if (raw.includes('\0') || (!bomSize && encoding !== 'utf-8' && nonTextControls.test(raw))) {
    throw new Error('This file contains binary data or uses an unrecognized text encoding.');
  }
  return { raw, encoding, bomSize };
}

function decodePlainText(bytes) {
  const { raw, encoding, bomSize } = decodeRaw(bytes);
  const newline = raw.includes('\r\n') ? '\r\n' : raw.includes('\r') ? '\r' : '\n';
  return { bytes, encoding, bomSize, newline, content: raw.replace(/\r\n?/g, '\n') };
}

function reopensAs(bytes, text) {
  try { return decodeRaw(bytes).raw === text; } catch { return false; }
}

function encodeWindows1252(text) {
  const bytes = Buffer.allocUnsafe(text.length);
  for (let i = 0; i < text.length; i++) {
    const byte = westernBytes.get(text[i]);
    if (byte === undefined) {
      const ch = String.fromCodePoint(text.codePointAt(i));
      throw new NeedsUnicodeEncoding(`Windows-1252 cannot store “${ch}”.`);
    }
    bytes[i] = byte;
  }
  // Some sequences of Western characters form a Unicode signature or valid
  // multibyte UTF-8 when written. Never save text that will reopen differently.
  if (!reopensAs(bytes, text)) {
    throw new NeedsUnicodeEncoding('These edits would reopen with different characters in Windows-1252.');
  }
  return bytes;
}

function encodePlainText(content, previous, useUtf8 = false) {
  if (previous && content === previous.content) return previous.bytes;
  if (content.includes('\0')) throw new Error('Plain-text files cannot contain a null character.');
  if (!content.isWellFormed()) throw new Error('This text contains an incomplete Unicode character and cannot be saved.');
  const raw = previous ? content.replace(/\r\n|\r|\n/g, previous.newline) : content;
  const encoding = previous?.encoding ?? 'utf-8';
  if (encoding === western) {
    if (useUtf8) return Buffer.concat([marks['utf-8'], Buffer.from(raw, 'utf8')]);
    return encodeWindows1252(raw);
  }
  if (encoding === 'utf-8') {
    const bytes = Buffer.from(raw, 'utf8');
    return previous?.bomSize || raw.startsWith('\uFEFF') ? Buffer.concat([marks[encoding], bytes]) : bytes;
  }
  const bytes = Buffer.from(raw, 'utf16le');
  if (encoding === 'utf-16be') bytes.swap16();
  // Add a signature if an edit removes the clues identifying an unmarked UTF-16 file.
  if (previous.bomSize || !bytes.length || !reopensAs(bytes, raw)) return Buffer.concat([marks[encoding], bytes]);
  return bytes;
}

module.exports = { decodePlainText, encodePlainText, NeedsUnicodeEncoding };
