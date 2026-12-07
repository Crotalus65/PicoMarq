// What kind of address a picture in a document has.
//
//   embedded   the picture itself, inside the document (data:image/png;base64,…)
//   web        a picture on a web site (https://…)
//   relative   a file, by where it is from the document's folder (pictures/photo.png)
//   absolute   a file, by its full path (C:\Users\…, /home/…, file:///…)
//   other      an address of some other kind, left alone
//   none       no address at all
//
// The same rule as addressKind in desktop/pictures.cjs.
export type PictureKind = "embedded" | "web" | "relative" | "absolute" | "other" | "none";

export function pictureKind(address: string | null | undefined): PictureKind {
  const text = String(address ?? "").trim();
  if (!text) return "none";
  if (/^data:/i.test(text)) return "embedded";
  if (/^https?:/i.test(text)) return "web";
  if (/^file:/i.test(text) || /^[A-Za-z]:[\\/]/.test(text) || /^[\\/]/.test(text)) return "absolute";
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(text)) return "other";
  return "relative";
}

/** A picture that is a file on this computer: it can be embedded. */
export function isLinkedFile(address: string | null | undefined): boolean {
  const kind = pictureKind(address);
  return kind === "relative" || kind === "absolute";
}

/** "1 picture" / "3 pictures". */
export function pictureCount(count: number): string {
  return `${count.toLocaleString()} ${count === 1 ? "picture" : "pictures"}`;
}
