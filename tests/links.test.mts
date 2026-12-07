import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRelativeLink, normalizeUrl, shouldAutoLink } from '../src/lib/links.ts';
import { hasRichFormatting } from '../src/lib/paste-html.ts';

test('an address typed into the link box becomes what it is', () => {
  // A web address gets https:// when it has no beginning of its own.
  assert.equal(normalizeUrl('example.com'), 'https://example.com');
  assert.equal(normalizeUrl(' www.example.com/a/page.html?x=1 '), 'https://www.example.com/a/page.html?x=1');
  assert.equal(normalizeUrl('http://example.com'), 'http://example.com');
  assert.equal(normalizeUrl('mailto:rick@example.com'), 'mailto:rick@example.com');
  // An e-mail address is one.
  assert.equal(normalizeUrl('rick@example.com'), 'mailto:rick@example.com');
  // Another document or picture, by where it is from this one, stays as typed.
  assert.equal(normalizeUrl('chapter2.md'), 'chapter2.md');
  assert.equal(normalizeUrl('notes/chapter2.md#opening'), 'notes/chapter2.md#opening');
  assert.equal(normalizeUrl('../cover.png'), '../cover.png');
  assert.equal(normalizeUrl('./drafts/one'), './drafts/one');
  assert.equal(normalizeUrl('#summary'), '#summary');
  assert.equal(normalizeUrl('chapter 2.md'), 'chapter%202.md');
  assert.equal(normalizeUrl(''), '');
});

test('what counts as a link to a file beside the document', () => {
  for (const address of ['chapter2.md', 'Notes.TXT', 'a/b.md', 'pictures/photo one.png', './x', '../x', '/x.md', '#top', 'report.pdf']) assert.equal(isRelativeLink(address), true, address);
  for (const address of ['example.com', 'example.com/a.md', 'https://x.md', 'mailto:a@b.c', '//server/share/x.md', '\\\\server\\x.md', 'C:\\x.md', '', 'name@host.com']) assert.equal(isRelativeLink(address), false, address);
});

test('a file name typed in the text stays a word; a web address becomes a link', () => {
  for (const text of ['notes.md', 'Chapter2.MD', 'draft.txt', 'archive.zip', 'clip.mov']) assert.equal(shouldAutoLink(text), false, text);
  for (const text of ['example.com', 'www.example.com/notes.md', 'https://notes.md', 'rick@example.com', 'example.md/page']) assert.equal(shouldAutoLink(text), true, text);
  for (const text of ['localhost', '192.168.1.1', 'word']) assert.equal(shouldAutoLink(text), false, text);
});

test('a pasted passage with formatting of its own is recognized', () => {
  for (const html of ['<p>a <b>bold</b> word</p>', '<P><STRONG>x</STRONG></P>', '<i>x</i>', '<em class="a">x</em>', '<a class="x" href="https://example.com">x</a>', '<h2>Title</h2>', '<ul><li>x</li></ul>', '<ol start="2"><li>x</li></ol>', '<table><tr><td>x</td></tr></table>', '<blockquote>x</blockquote>', '<b style="font-weight:normal" id="docs-internal-guid-1"><span>x</span></b>']) assert.equal(hasRichFormatting(html), true, html);
  // A code editor's copy of Markdown source, plain paragraphs, and nothing at all.
  for (const html of ['<div style="color:#000"><div><span style="color:#00f">1. item</span></div><br></div>', '<p class="MsoNormal">1. item</p>', '<span>text</span>', '<body><img src="x.png"></body>', '<pre><code>- item</code></pre>', '']) assert.equal(hasRichFormatting(html), false, html);
});
