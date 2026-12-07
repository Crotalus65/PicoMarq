// Reading Markdown into the editor.
//
// One rule is added to what TipTap's parser gives (1.7.0): a line break
// inside a paragraph is a space. That is what Markdown says it is, and what
// every other program shows. Through 1.6.1 the break stayed in the text, and
// the editor displays text as it stands, so a file wrapped by another program
// (Pandoc wraps at 72 columns unless told otherwise) showed as a narrow
// column of short lines that did not fill the window. A line break that is
// meant (two spaces or a backslash before it, or <br>) is a node of its own
// and is not touched. Code blocks and front matter keep their lines.

import type { JSONContent } from "@tiptap/core";

/** The part of TipTap's MarkdownManager this module relies on. */
export interface MarkdownParser {
  parse: (markdown: string) => JSONContent;
}

// Blocks whose text is kept line for line.
const VERBATIM = new Set(["codeBlock", "frontmatter"]);
const SOFT_BREAK = /[ \t]*\n[ \t]*/g;

function joinSoftBreaks(node: JSONContent): void {
  if (node.type === "text") {
    const text = node.text;
    if (text && text.includes("\n") && !node.marks?.some((mark) => mark.type === "code")) {
      node.text = text.replace(SOFT_BREAK, " ");
    }
    return;
  }
  if (!node.content || (node.type && VERBATIM.has(node.type))) return;
  for (const child of node.content) joinSoftBreaks(child);
}

/** Markdown as the document the editor shows. */
export function parseMarkdown(manager: MarkdownParser, markdown: string): JSONContent {
  const document = manager.parse(markdown);
  joinSoftBreaks(document);
  return document;
}

// What a line of plain text has to look like for Markdown to give it a
// meaning that depends on the lines around it.
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const LIST_ITEM = /^[ \t]*(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)/;
const QUOTE = /^ {0,3}>/;
const TABLE_ROW = /^[ \t]*\|/;
const UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/;
const INDENTED = /^(?: {2,}|\t)/;

function structural(line: string): boolean {
  return LIST_ITEM.test(line) || QUOTE.test(line) || TABLE_ROW.test(line) || INDENTED.test(line);
}

/**
 * Plain text as Markdown that reads the same: for File > Convert to Markdown.
 *
 * In a text file every line stands by itself. In Markdown, lines that follow
 * one another without an empty line between them are one paragraph. So an
 * empty line goes between two lines of plain writing, which keeps each of
 * them a paragraph of its own. Lines that Markdown reads together on purpose
 * are left as they are: list items, quotations, table rows, indented lines,
 * a line of = or - under a heading, anything between code fences, and front
 * matter at the top. Nothing else about the text is changed.
 */
export function plainTextToMarkdown(text: string): string {
  const lines = text.split("\n");
  const out: string[] = [];
  let fence: string | null = null;
  let frontMatter = lines.length > 1 && /^---[ \t]*$/.test(lines[0]);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    out.push(line);
    if (frontMatter) {
      if (i > 0 && /^---[ \t]*$/.test(line)) frontMatter = false;
      continue;
    }
    const fenceMatch = FENCE.exec(line);
    if (fence) {
      if (fenceMatch && fenceMatch[1][0] === fence[0] && fenceMatch[1].length >= fence.length && line.trim() === fenceMatch[1]) fence = null;
      continue;
    }
    if (fenceMatch) {
      fence = fenceMatch[1];
      continue;
    }
    const next = lines[i + 1];
    if (next === undefined || line.trim() === "" || next.trim() === "") continue;
    if (structural(line) || structural(next) || UNDERLINE.test(next) || FENCE.test(next)) continue;
    out.push("");
  }
  return out.join("\n");
}
