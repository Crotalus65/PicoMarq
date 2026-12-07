import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown, plainTextToMarkdown } from "../src/lib/markdown-parse.ts";

const text = (value: string, marks?: Array<{ type: string }>) => ({ type: "text", text: value, ...(marks ? { marks } : {}) });
const parser = (document: unknown) => ({ parse: () => structuredClone(document) as never });

test("a line break inside a paragraph is a space", () => {
  const document = { type: "doc", content: [
    { type: "paragraph", content: [text("wrapped at sixty by\nanother program,  \n  with spaces around")] },
    { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("an item\n  continued"), text("\n"), text("bold", [{ type: "bold" }])] }] }] },
  ] };
  const parsed = parseMarkdown(parser(document), "");
  assert.equal(parsed.content![0].content![0].text, "wrapped at sixty by another program, with spaces around");
  const item = parsed.content![1].content![0].content![0].content!;
  assert.deepEqual(item.map((node) => node.text), ["an item continued", " ", "bold"]);
});

test("code, front matter and meant line breaks keep their lines", () => {
  const document = { type: "doc", content: [
    { type: "frontmatter", content: [text("title: x\nauthor: y")] },
    { type: "codeBlock", content: [text("line one\nline two")] },
    { type: "paragraph", content: [text("in `code`\nspans", [{ type: "code" }]), { type: "hardBreak" }, text("after the break")] },
  ] };
  const parsed = parseMarkdown(parser(document), "");
  assert.equal(parsed.content![0].content![0].text, "title: x\nauthor: y");
  assert.equal(parsed.content![1].content![0].text, "line one\nline two");
  assert.equal(parsed.content![2].content![0].text, "in `code`\nspans");
  assert.equal(parsed.content![2].content![1].type, "hardBreak");
});

test("Convert to Markdown: each line of plain writing becomes a paragraph", () => {
  assert.equal(plainTextToMarkdown("Dear Ruth,\nThank you for the draft.\nI read it twice.\n\nYours,\nRick\n"),
    "Dear Ruth,\n\nThank you for the draft.\n\nI read it twice.\n\nYours,\n\nRick\n");
  assert.equal(plainTextToMarkdown("One line only"), "One line only");
  assert.equal(plainTextToMarkdown(""), "");
  assert.equal(plainTextToMarkdown("a\n\n\nb"), "a\n\n\nb");
});

test("Convert to Markdown: lines that Markdown reads together are left alone", () => {
  const list = "Shopping:\n- milk\n- eggs\n  from the farm\n1. first\n2. second";
  assert.equal(plainTextToMarkdown(list), list);
  const table = "| a | b |\n|---|---|\n| 1 | 2 |";
  assert.equal(plainTextToMarkdown(table), table);
  const quote = "> one\n> two";
  assert.equal(plainTextToMarkdown(quote), quote);
  const heading = "Title\n=====\nBody one\nBody two";
  assert.equal(plainTextToMarkdown(heading), "Title\n=====\n\nBody one\n\nBody two");
  const code = "Before\n```\nlet a = 1;\nlet b = 2;\n```\nAfter one\nAfter two";
  // The closing fence ends the code by itself: no empty line is needed after it.
  assert.equal(plainTextToMarkdown(code), "Before\n```\nlet a = 1;\nlet b = 2;\n```\nAfter one\n\nAfter two");
  const front = "---\ntitle: x\nauthor: y\n---\nFirst\nSecond";
  assert.equal(plainTextToMarkdown(front), "---\ntitle: x\nauthor: y\n---\nFirst\n\nSecond");
  const indented = "Poem:\n    indented line\n    another";
  assert.equal(plainTextToMarkdown(indented), indented);
});
