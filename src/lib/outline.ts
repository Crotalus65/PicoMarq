// The outline: a document's headings, in order.

export interface OutlineEntry {
  /** 1 for Heading 1 … 6 for Heading 6. */
  level: number;
  text: string;
  /** Where the heading starts: a document position in the formatted view, a character offset in Markdown Source. */
  at: number;
}

// "## Title" with up to three spaces in front; closing #s are not part of the title.
const HEADING_LINE = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/** A heading's words without the Markdown that formats them. */
function plainHeadingText(text: string): string {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\\([\\`*_{}[\]()#+\-.!~>|])/g, "$1")
    .replace(/(\*\*|__|\*|_|~~|`)/g, "")
    .trim();
}

/**
 * The headings of Markdown source: lines that begin with one to six # signs.
 * Lines inside fenced code and front matter are not headings.
 */
export function outlineOfMarkdown(source: string): OutlineEntry[] {
  const entries: OutlineEntry[] = [];
  let offset = 0;
  let fence: string | null = null;
  let frontMatter = false;
  const lines = source.split("\n");
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (index === 0 && /^---[ \t]*$/.test(line)) frontMatter = true;
    else if (frontMatter) {
      if (/^---[ \t]*$/.test(line)) frontMatter = false;
    } else if (fence) {
      const closing = FENCE.exec(line);
      if (closing && closing[1][0] === fence[0] && closing[1].length >= fence.length && !line.slice(closing[0].length).trim()) fence = null;
    } else {
      const opening = FENCE.exec(line);
      if (opening) fence = opening[1];
      else {
        const heading = HEADING_LINE.exec(line);
        if (heading) entries.push({ level: heading[1].length, text: plainHeadingText(heading[2]), at: offset });
      }
    }
    offset += line.length + 1;
  }
  return entries;
}

/** The heading the caret is under: the last one that starts at or before `position`, or -1 above the first. */
export function currentHeading(entries: OutlineEntry[], position: number): number {
  let low = 0;
  let high = entries.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (entries[middle].at <= position) { found = middle; low = middle + 1; } else high = middle - 1;
  }
  return found;
}

/** Whether two outlines show the same thing. */
export function sameOutline(a: OutlineEntry[], b: OutlineEntry[]): boolean {
  return a.length === b.length && a.every((entry, index) => entry.level === b[index].level && entry.text === b[index].text && entry.at === b[index].at);
}
