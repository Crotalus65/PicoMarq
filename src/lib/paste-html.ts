// Pasting from a word processor or a web page.
//
// The clipboard carries such a passage twice: as formatted HTML and as plain
// text. PicoMarQ reads plain text that looks like Markdown as Markdown, so
// that Markdown copied from elsewhere arrives formatted. Through 1.6.1 it
// did so whenever the plain text had a numbered list or a line starting with
// a dash, an asterisk or ">", even when the passage came from Word or a web
// page, and the bold, the italics and the links, which only the HTML had,
// were lost. Now a passage whose HTML carries formatting of its own is
// pasted from the HTML.

// Elements that only formatted text has. A code editor's copy (colored
// <div> and <span> elements around Markdown source) has none of them and is
// still read as Markdown.
const FORMATTING = /<(?:b|strong|i|em|u|s|del|h[1-6]|ul|ol|table|blockquote)(?=[\s>/])|<a\s[^>]*\bhref\s*=/i;

/** Whether pasted HTML carries formatting that its plain-text form lacks. */
export function hasRichFormatting(html: string): boolean {
  return FORMATTING.test(html);
}

// A passage can bring a style sheet with it (a <style> element). Word puts
// one into everything it copies. Until 1.7.0 nothing read such a sheet: the
// formatting PicoMarQ keeps is the formatting the passage itself carries
// (<b>, <i>, <a href>, lists). Since version 1.42 the editing library applies
// a pasted style sheet to the passage before reading it, and with Word's
// sheet that changes what arrives: the sheet underlines every link, so each
// link pasted from Word came in underlined, [<u>text</u>](address), and a
// heading whose style is bold came in as # **Heading**. The sheets are left
// out, so that a paste gives what it gave before.
const STYLE_SHEET = /<style\b[^>]*>[\s\S]*?<\/style\s*>/gi;

/** Pasted HTML without the style sheets that came inside it. */
export function withoutStyleSheets(html: string): string {
  return html.includes("<") ? html.replace(STYLE_SHEET, "") : html;
}

// Word writes each list item as a paragraph of its own, with the bullet or
// number as text in front (marked "mso-list:Ignore") and the list and level
// in the paragraph's style ("mso-list:l0 level2 lfo1").
const WORD_LIST = /mso-list\s*:/i;
const WORD_LIST_LEVEL = /mso-list\s*:[^;"']*level(\d+)/i;
const WORD_LIST_MARKER = /mso-list\s*:\s*ignore/i;

/**
 * Word's list paragraphs made into real lists, so that they arrive as lists
 * and not as paragraphs that begin with a bullet character. Other HTML is
 * returned as it is.
 */
export function wordListsToHtml(html: string): string {
  if (!WORD_LIST.test(html) || typeof DOMParser === "undefined") return html;
  let document: Document;
  try {
    document = new DOMParser().parseFromString(html, "text/html");
  } catch {
    return html;
  }
  const items = Array.from(document.body.querySelectorAll<HTMLElement>("p, h1, h2, h3, h4, h5, h6"))
    .filter((element) => element.tagName === "P" && WORD_LIST_LEVEL.test(element.getAttribute("style") ?? ""));
  if (!items.length) return html;
  const seen = new Set<HTMLElement>();
  for (const first of items) {
    if (seen.has(first) || !first.parentNode) continue;
    // The run of list paragraphs that follow one another.
    const run: HTMLElement[] = [];
    for (let element: Element | null = first; element instanceof HTMLElement && items.includes(element); element = element.nextElementSibling) {
      run.push(element);
      seen.add(element);
    }
    // One list for each level, opened and closed as the levels go down and up.
    const open: Array<{ level: number; list: HTMLElement; item: HTMLElement | null }> = [];
    let outer: HTMLElement | null = null;
    for (const paragraph of run) {
      const level = Number(WORD_LIST_LEVEL.exec(paragraph.getAttribute("style") ?? "")?.[1] ?? 1);
      let marker = "";
      for (const part of Array.from(paragraph.querySelectorAll<HTMLElement>("[style]"))) {
        if (!WORD_LIST_MARKER.test(part.getAttribute("style") ?? "") || !part.isConnected) continue;
        marker += part.textContent ?? "";
        part.remove();
      }
      const numbered = /^\s*(?:\(?[0-9]+|\(?[a-zA-Z]{1,3})[.)]\s*$/.test(marker.replace(/ /g, " "));
      while (open.length && open[open.length - 1].level > level) open.pop();
      let current = open[open.length - 1];
      if (!current || current.level < level) {
        const list = document.createElement(numbered ? "ol" : "ul");
        if (current?.item) current.item.appendChild(list);
        else if (!outer) outer = list;
        else outer.appendChild(list);
        current = { level, list, item: null };
        open.push(current);
      }
      const item = document.createElement("li");
      const text = document.createElement("p");
      while (paragraph.firstChild) text.appendChild(paragraph.firstChild);
      item.appendChild(text);
      current.list.appendChild(item);
      current.item = item;
    }
    if (outer) first.parentNode.insertBefore(outer, first);
    for (const paragraph of run) paragraph.remove();
  }
  return document.body.innerHTML;
}
