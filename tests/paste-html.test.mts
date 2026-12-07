import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasRichFormatting, withoutStyleSheets } from '../src/lib/paste-html.ts';

// The sheet Word puts into everything it copies, shortened.
const WORD_SHEET = `<style>
<!--
 /* Style Definitions */
 p.MsoNormal, li.MsoNormal, div.MsoNormal
	{margin:0in;
	font-size:11.0pt;
	font-family:"Calibri",sans-serif;}
h1
	{font-size:16.0pt;
	font-weight:bold;}
a:link, span.MsoHyperlink
	{color:#0563C1;
	text-decoration:underline;}
-->
</style>`;
const BODY = '<body lang=EN-US><!--StartFragment--><h1>Method</h1><p class=MsoNormal>See <a href="https://example.com/paper">the paper</a> for <b>details</b>.</p><!--EndFragment--></body>';

test('a style sheet that comes with a pasted passage is left out', () => {
  const pasted = `<html><head><meta name=Generator content="Microsoft Word 15">${WORD_SHEET}</head>${BODY}</html>`;
  const kept = withoutStyleSheets(pasted);
  assert.equal(kept, `<html><head><meta name=Generator content="Microsoft Word 15"></head>${BODY}</html>`);
  assert.ok(!/text-decoration|font-weight|<style/i.test(kept));
  // The passage's own formatting is still there to be read.
  assert.ok(hasRichFormatting(kept));
});

test('every sheet goes, however its tag is written', () => {
  assert.equal(withoutStyleSheets('<STYLE type="text/css">p { color: red }</STYLE><p>one</p><style\n media="screen">b{font-weight:400}</style ><p>two</p>'), '<p>one</p><p>two</p>');
  assert.equal(withoutStyleSheets('<style></style><p>empty sheet</p>'), '<p>empty sheet</p>');
});

test('a passage without a style sheet is returned as it is', () => {
  for (const html of [
    '<p>Plain <b>bold</b> and <a href="https://example.com">link</a>.</p>',
    // Formatting written on the elements themselves is the passage's own and stays.
    '<p style="font-weight:bold">Bold by its own style</p><span style="text-decoration: underline">underlined</span>',
    '<ul data-pm-slice="2 2 []"><li><p>copied inside PicoMarQ</p></li></ul>',
    '<p>The word style and the element &lt;style&gt; in text.</p>',
    '<stylesheet>not a style element</stylesheet>',
    'no tags at all',
    '',
  ]) assert.equal(withoutStyleSheets(html), html);
});
