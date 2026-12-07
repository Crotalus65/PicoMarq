// What an address typed into the link box, or into [text](address), becomes.
//
// Through 1.6.1 anything without "https:" in front got it: an e-mail address
// became https://name@host and a link to another chapter became
// https://chapter2.md, neither of which goes anywhere.

const SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const EMAIL = /^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/;
// Endings that say "a file" for a single name with no folder in front of it.
// Without them "chapter2.md" would be a web site in Moldova (.md).
const FILE_ENDING = /\.(?:md|markdown|txt|pdf|docx?|odt|rtf|html?|epub|png|jpe?g|gif|webp|svg|csv|zip|mov)$/i;
// File names that are also web addresses as far as their looks go. Typed in
// the text, they stay words.
const FILE_NAME_IN_TEXT = /\.(?:md|markdown|txt|zip|mov)$/i;

/**
 * Whether an address points to a file or a place by where it is from the
 * document: chapter2.md, notes/draft.md, ../cover.png, #heading. Such an
 * address is kept as it was typed.
 */
export function isRelativeLink(address: string): boolean {
  const trimmed = address.trim();
  if (!trimmed || SCHEME.test(trimmed) || /^(?:\/\/|\\)/.test(trimmed)) return false;
  if (/^(?:#|\/|\.\.?\/)/.test(trimmed)) return true;
  const path = trimmed.split(/[?#]/)[0];
  if (path.includes("/")) return !path.split("/")[0].includes(".");
  return FILE_ENDING.test(path);
}

/**
 * The address to store for what was typed: as it is when it names its own
 * kind (https:, mailto:, file:) or is relative to the document; an e-mail
 * address gets "mailto:"; anything else is a web address and gets "https://".
 */
export function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  if (SCHEME.test(trimmed)) return trimmed;
  if (EMAIL.test(trimmed)) return `mailto:${trimmed}`;
  // Markdown ends an address at a space: a space in a file name is written %20.
  if (isRelativeLink(trimmed)) return trimmed.replace(/ /g, "%20");
  return `https://${trimmed}`;
}

/**
 * Whether text typed in the document may turn into a link by itself. The
 * editor's own rule (a name with a dot in it, a web address, an e-mail
 * address), except that the name of a file stays a word: "notes.md" is a
 * file to a writer, although .md is also a country's ending for web sites.
 */
export function shouldAutoLink(text: string): boolean {
  const hasProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  const hasMaybeProtocol = /^[a-z][a-z0-9+.-]*:/i.test(text);
  if (hasProtocol || (hasMaybeProtocol && !text.includes("@"))) return true;
  const withoutUser = text.includes("@") ? (text.split("@").pop() as string) : text;
  const host = withoutUser.split(/[/?#:]/)[0];
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;
  if (!host.includes(".")) return false;
  if (!/[/@?#:]/.test(text) && FILE_NAME_IN_TEXT.test(text)) return false;
  return true;
}
