import { Extension, Mark, Node, type JSONContent, type MarkdownToken, type MarkdownTokenizer } from "@tiptap/core";

/**
 * Things a writer's Markdown file holds that the editor has no formatting
 * for, kept as they are (1.7.0).
 *
 * Through 1.6.1 a save after any edit in the formatted view damaged them:
 *
 * - A footnote, `[^1]` with `[^1]: Ibid.` below. marked reads a one-word
 *   note as a link definition, so the note's line vanished and the reference
 *   became the link `[^1](Ibid.)`. Any other note kept its text but was
 *   written with backslashes (`\[^1\]`), which Pandoc and the rest then print
 *   as plain text. markdown-escape.ts now writes the brackets of a footnote
 *   as they are; this file keeps marked from reading the note's line as a
 *   link definition.
 * - An HTML comment, `<!-- check this date -->`, which writers use for notes
 *   to themselves because no other program shows it. TipTap reads HTML with
 *   the browser's parser, and that drops comments. A comment is now a small
 *   gray marker in the text that cannot be typed in; it is written back
 *   character for character.
 * - `<sup>`, `<sub>` and `<mark>`, which TipTap dropped while keeping the
 *   text inside ("E = mc2"). They are marks now, saved as the same HTML, the
 *   way underline is saved as `<u>`.
 */

const COMMENT = /^<!--[\s\S]*?-->/;
const COMMENT_BLOCK = /^( {0,3})(<!--[\s\S]*?-->)([^\n]*)(?:\n|$)/;

/** What the marker shows: the words of the comment, without its fences. */
function commentWords(comment: string): string {
  return comment.replace(/^<!--/, "").replace(/-->$/, "").trim() || "comment";
}

const commentTokenizer: MarkdownTokenizer = {
  name: "htmlComment",
  level: "inline",
  start: "<!--",
  tokenize(src: string) {
    const match = COMMENT.exec(src);
    if (!match) return undefined;
    return { type: "htmlComment", raw: match[0], text: match[0] };
  },
};

/** An HTML comment inside a line of text. */
export const HtmlComment = Node.create({
  name: "htmlComment",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      // The whole comment, fences included, exactly as it stands in the file.
      text: {
        default: "<!-- -->",
        parseHTML: (element) => element.getAttribute("data-comment") ?? "<!-- -->",
        renderHTML: (attributes) => ({ "data-comment": attributes.text }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-html-comment]" }];
  },

  renderHTML({ node }) {
    return [
      "span",
      {
        "data-html-comment": "",
        "data-comment": node.attrs.text,
        class: "html-comment",
        spellcheck: "false",
        title: "A comment: saved in the file as <!-- … -->, which other Markdown programs do not show. Change its words in Markdown Source.",
      },
      commentWords(String(node.attrs.text ?? "")),
    ];
  },

  markdownTokenName: "htmlComment",
  markdownTokenizer: commentTokenizer,

  parseMarkdown(token: MarkdownToken, helpers) {
    return helpers.createNode("htmlComment", { text: token.raw ?? "<!-- -->" });
  },

  renderMarkdown(node: JSONContent) {
    return String(node.attrs?.text ?? "");
  },
});

/**
 * A comment that starts a block of its own (after an empty line). marked
 * hands a block tokenizer the whole rest of the document at the start of
 * every block, so this one looks at the first characters only.
 */
const commentBlockTokenizer: MarkdownTokenizer = {
  name: "htmlCommentBlock",
  level: "block",
  // Never cuts a paragraph short: a comment in the middle of one is read by
  // the inline tokenizer above.
  start: () => -1,
  tokenize(src: string, _tokens, lexer) {
    const first = src.charCodeAt(0);
    if (first !== 60 /* < */ && first !== 32 /* space */) return undefined;
    const match = COMMENT_BLOCK.exec(src);
    if (!match) return undefined;
    const rest = match[3];
    return {
      type: "htmlCommentBlock",
      raw: match[0],
      text: match[2],
      tokens: rest.trim() ? lexer.inlineTokens(rest) : [],
    };
  },
};

export const HtmlCommentBlock = Extension.create({
  name: "htmlCommentBlock",
  markdownTokenName: "htmlCommentBlock",
  markdownTokenizer: commentBlockTokenizer,
  parseMarkdown(token: MarkdownToken, helpers) {
    const comment = helpers.createNode("htmlComment", { text: token.text ?? "<!-- -->" });
    const rest = token.tokens && token.tokens.length ? helpers.parseInline(token.tokens) : [];
    return helpers.createNode("paragraph", undefined, [comment, ...rest]);
  },
});

// The line of a footnote, "[^label]: its text", with the lines that follow
// it up to an empty line or the next footnote.
const FOOTNOTE_DEFINITION = /^ {0,3}\[\^([^\]\s]+)\]:[ \t]*([^\n]*(?:\n(?! {0,3}\[\^[^\]\s]+\]:)(?![ \t]*(?:\n|$))[^\n]+)*)(?:\n|$)/;

const footnoteTokenizer: MarkdownTokenizer = {
  name: "footnoteDefinition",
  level: "block",
  start: () => -1,
  tokenize(src: string, _tokens, lexer) {
    const first = src.charCodeAt(0);
    if (first !== 91 /* [ */ && first !== 32 /* space */) return undefined;
    const match = FOOTNOTE_DEFINITION.exec(src);
    if (!match) return undefined;
    return {
      type: "footnoteDefinition",
      raw: match[0],
      text: match[1],
      tokens: match[2].trim() ? lexer.inlineTokens(match[2]) : [],
    };
  },
};

/**
 * A footnote's own line is an ordinary paragraph that begins "[^1]: ", so
 * its words can be edited and formatted like any others. This only keeps
 * marked from taking the line for a link definition.
 */
export const FootnoteDefinition = Extension.create({
  name: "footnoteDefinition",
  markdownTokenName: "footnoteDefinition",
  markdownTokenizer: footnoteTokenizer,
  parseMarkdown(token: MarkdownToken, helpers) {
    const label = helpers.createTextNode(`[^${token.text ?? ""}]: `);
    const rest = token.tokens && token.tokens.length ? helpers.parseInline(token.tokens) : [];
    return helpers.createNode("paragraph", undefined, [label, ...rest]);
  },
});

/**
 * A mark saved as an HTML tag. The priority is above every Markdown mark's
 * (see Underline.ts): the tag sits innermost, with bold, italic and links
 * around it, because Markdown inside an HTML tag would be read as plain
 * text when the file is opened again.
 */
function htmlMark(name: string, tag: string, priority: number, excludes?: string) {
  return Mark.create({
    name,
    priority,
    ...(excludes ? { excludes } : {}),
    parseHTML() {
      return [{ tag }];
    },
    renderHTML({ HTMLAttributes }) {
      return [tag, HTMLAttributes, 0];
    },
    renderMarkdown: (node: JSONContent, helpers) => `<${tag}>${helpers.renderChildren(node)}</${tag}>`,
  });
}

export const Superscript = htmlMark("superscript", "sup", 1002, "subscript");
export const Subscript = htmlMark("subscript", "sub", 1003, "superscript");
export const Highlight = htmlMark("highlight", "mark", 1004);

/** Everything above, for the editor's list of extensions. */
export const MarkdownPassThrough = [HtmlComment, HtmlCommentBlock, FootnoteDefinition, Superscript, Subscript, Highlight];
