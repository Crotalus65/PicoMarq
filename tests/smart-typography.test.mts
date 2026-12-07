import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertTypography, convertMarkdownTypography, keystrokeReplacement, insideProtectedMarkdown, quoteState } from '../src/lib/smart-typography.ts';

test('quotes, dashes and ellipses in plain prose', () => {
  assert.equal(convertTypography(`"Hello," she said -- "it's Ruth's book..."`).text, `“Hello,” she said — “it’s Ruth’s book…”`);
  assert.equal(convertTypography(`'Tis the '90s ('quoted')`).text, `’Tis the ’90s (‘quoted’)`);
  assert.equal(convertTypography(`a--b ---rule--- ----`).text, `a—b ---rule--- ----`);
  assert.equal(convertTypography(`wait.... and ...`).text, `wait…. and …`);
  assert.equal(convertTypography(`"`, 'a').text, '”');
  assert.equal(convertTypography(`"`, '—').text, '“');
  assert.equal(convertTypography('no changes here').count, 0);
  assert.equal(convertTypography(`"x" -- ...`).count, 4);
});

test('as-you-type replacements in the source view', () => {
  assert.deepEqual(keystrokeReplacement('ab--', 4), { from: 2, to: 4, text: '—' });
  assert.deepEqual(keystrokeReplacement('ab—-', 4), { from: 2, to: 4, text: '---' });
  assert.equal(keystrokeReplacement('ab---', 5), null);
  assert.deepEqual(keystrokeReplacement('so...', 5), { from: 2, to: 5, text: '…' });
  assert.equal(keystrokeReplacement('so....', 6), null);
  assert.deepEqual(keystrokeReplacement('say "', 5), { from: 4, to: 5, text: '“' });
  assert.deepEqual(keystrokeReplacement('say "hi"', 8), { from: 7, to: 8, text: '”' });
  assert.deepEqual(keystrokeReplacement(`it'`, 3), { from: 2, to: 3, text: '’' });
  assert.deepEqual(keystrokeReplacement(`('`, 2), { from: 1, to: 2, text: '‘' });
  assert.equal(keystrokeReplacement('plain', 5), null);
});

test('backslash escapes in Markdown source are left alone', () => {
  // The typed character is escaped.
  assert.equal(keystrokeReplacement('say \\"', 6), null);
  assert.equal(keystrokeReplacement("it\\'", 4), null);
  assert.equal(keystrokeReplacement('a\\-', 3), null);
  // The first of a pair is escaped: "\--" and "\..." are Pandoc's literal hyphens and periods.
  assert.equal(keystrokeReplacement('a\\--', 4), null);
  assert.equal(keystrokeReplacement('so\\...', 6), null);
  // An escaped backslash does not escape what follows it.
  assert.deepEqual(keystrokeReplacement('C:\\\\"', 5), { from: 4, to: 5, text: '”' });
  assert.deepEqual(keystrokeReplacement('a\\\\--', 5), { from: 3, to: 5, text: '—' });
  // Whole-document conversion copies each escape and its character through.
  assert.equal(convertMarkdownTypography('He said \\"no\\" -- then \\-- and \\... wait...').text, 'He said \\"no\\" — then \\-- and \\... wait…');
  assert.equal(convertMarkdownTypography('1986\\. "Year" of C:\\\\Users "x"').text, '1986\\. “Year” of C:\\\\Users “x”');
  assert.equal(convertMarkdownTypography('\\`not code "x"` and \\$\\$ "y"').text, '\\`not code “x”` and \\$\\$ “y”');
});

test('protected regions while typing Markdown', () => {
  assert.equal(insideProtectedMarkdown('---\ntitle: "x"\n', 13), true);
  assert.equal(insideProtectedMarkdown('---\ntitle: x\n---\n"', 18), false);
  assert.equal(insideProtectedMarkdown('```js\nvar x = "', 15), true);
  assert.equal(insideProtectedMarkdown('```js\nx\n```\n"', 13), false);
  assert.equal(insideProtectedMarkdown('use `code "', 11), true);
  assert.equal(insideProtectedMarkdown('use `code` "', 12), false);
  assert.equal(insideProtectedMarkdown("$5 and '", 8), false);
  assert.equal(insideProtectedMarkdown("$$f'", 4), true);
  assert.equal(insideProtectedMarkdown('[t](http://x/"', 14), true);
  assert.equal(insideProtectedMarkdown('[t](http://x/) "', 16), false);
  assert.equal(insideProtectedMarkdown('<a href="', 9), true);
  assert.equal(insideProtectedMarkdown('| a | b |\n|--', 13), true);
  assert.equal(insideProtectedMarkdown('[ref]: http://x "', 17), true);
  assert.equal(insideProtectedMarkdown('<!-- note --', 12), true);
});

test('whole-document conversion leaves Markdown syntax alone', () => {
  const md = [
    '---', 'title: "Front matter stays"', '---', '', '# "Heading"', '',
    `Ruth's "quote" -- and more...`, '', '```', 'code "stays" -- ...', '```', '',
    'Inline `code "x"` and $5 \'or\' $10 and $$f\'(x)$$ and [link "t"](http://e.com/a--b "title") <b class="c">x</b>.', '',
    '| A | B |', '| -- | --- |', '| "x" | y |', '', '[ref]: http://example.com "Title"', '',
    '$$', "f'(x)", '$$', '', '<!--', 'comment "x"', '-->', '', '---', '', 'Last "one"', '[[Ruth\'s note]]',
  ].join('\n');
  const result = convertMarkdownTypography(md);
  const expected = [
    '---', 'title: "Front matter stays"', '---', '', '# “Heading”', '',
    `Ruth’s “quote” — and more…`, '', '```', 'code "stays" -- ...', '```', '',
    'Inline `code "x"` and $5 ‘or’ $10 and $$f\'(x)$$ and [link “t”](http://e.com/a--b "title") <b class="c">x</b>.', '',
    '| A | B |', '| -- | --- |', '| “x” | y |', '', '[ref]: http://example.com "Title"', '',
    '$$', "f'(x)", '$$', '', '<!--', 'comment "x"', '-->', '', '---', '', 'Last “one”', '[[Ruth\'s note]]',
  ].join('\n');
  assert.equal(result.text, expected);
  assert.equal(result.count, 15);
  assert.equal(convertMarkdownTypography(expected).count, 0);
  assert.equal(convertMarkdownTypography('').text, '');
});

test('an apostrophe, not an opening quote, where the front of a word or a year was left off', () => {
  assert.equal(convertTypography(`rock 'n' roll and salt 'n pepper`).text, `rock ’n’ roll and salt ’n pepper`);
  assert.equal(convertTypography(`'Twas late, so get 'em 'til dawn, 'cause 'tis the '68 season.`).text, `’Twas late, so get ’em ’til dawn, ’cause ’tis the ’68 season.`);
  // A quotation keeps its opening quote: a title that is a longer number, a
  // single digit, and words that only begin like the ones above.
  assert.equal(convertTypography(`'1984' and '5' and 'emphasis' and 'tissue' and 'n-gram'`).text, `‘1984’ and ‘5’ and ‘emphasis’ and ‘tissue’ and ‘n-gram’`);
  assert.equal(convertTypography(`She said, 'Tomorrow.'`).text, `She said, ‘Tomorrow.’`);
});

test('a quote after a dash closes an open quotation and opens otherwise', () => {
  assert.equal(convertTypography(`"I thought--"`).text, `“I thought—”`);
  assert.equal(convertTypography(`He said--"hello"`).text, `He said—“hello”`);
  assert.equal(convertTypography(`"Yes--"he coughed--"no."`).text, `“Yes—”he coughed—“no.”`);
  assert.equal(convertTypography(`"Wait--" she said. "Stop--"`).text, `“Wait—” she said. “Stop—”`);
  assert.equal(convertTypography(`'Don't--' he began`).text, `‘Don’t—’ he began`);
  assert.equal(convertTypography(`then--'so it goes'`).text, `then—‘so it goes’`);
  // The text ahead of a run, in another formatting, tells what is open.
  assert.equal(convertTypography(`--"`, 't', '“I thought').text, `—”`);
  assert.equal(convertTypography(`--"`, 't', 'I thought').text, `—“`);
  assert.deepEqual(quoteState(`“one” and “two`), { double: true, single: false });
  assert.deepEqual(quoteState(`‘don’t`), { double: false, single: true });
  assert.deepEqual(quoteState(`‘don’t’ `), { double: false, single: false });
});

test('two hyphens between numbers become an en dash', () => {
  assert.equal(convertTypography(`pages 12--15, 1914--1918, a--b, 3 -- 4, 7--up`).text, `pages 12–15, 1914–1918, a—b, 3 — 4, 7—up`);
  assert.equal(convertTypography(`12-15 and 2024-01-05 stay`).count, 0);
  assert.equal(convertMarkdownTypography('| 1--2 |\n|---|\n| `3--4` |').text, '| 1–2 |\n|---|\n| `3--4` |');
});

test('as-you-type: what follows puts an earlier character right', () => {
  // 12-- became 12—; the next digit makes the dash an en dash.
  assert.deepEqual(keystrokeReplacement('12—1', 4), { from: 2, to: 4, text: '–1' });
  assert.equal(keystrokeReplacement('a—1', 3), null);
  // The ’90s and the summer of ’68; ‘1984’ keeps its quote.
  assert.deepEqual(keystrokeReplacement('the ‘90s', 8), { from: 4, to: 8, text: '’90s' });
  assert.deepEqual(keystrokeReplacement('of ‘68 ', 7), { from: 3, to: 7, text: '’68 ' });
  assert.equal(keystrokeReplacement('‘198', 4), null);
  assert.equal(keystrokeReplacement('‘1984', 5), null);
  // ’tis, get ’em, rock ’n’ roll.
  assert.deepEqual(keystrokeReplacement('‘tis ', 5), { from: 0, to: 5, text: '’tis ' });
  assert.deepEqual(keystrokeReplacement('get ‘em.', 8), { from: 4, to: 8, text: '’em.' });
  assert.deepEqual(keystrokeReplacement("rock ‘n'", 8), { from: 5, to: 8, text: '’n’' });
  assert.deepEqual(keystrokeReplacement('salt ‘n ', 8), { from: 5, to: 8, text: '’n ' });
  assert.equal(keystrokeReplacement('‘n-', 3), null);
  assert.equal(keystrokeReplacement('‘tissue ', 8), null);
  assert.equal(keystrokeReplacement('‘the ', 5), null);
  // A quote after a dash: closing when a quotation is open in the paragraph.
  assert.deepEqual(keystrokeReplacement('“I thought—"', 12), { from: 11, to: 12, text: '”' });
  assert.deepEqual(keystrokeReplacement('He said—"', 9), { from: 8, to: 9, text: '“' });
  assert.deepEqual(keystrokeReplacement('“Done.”\n\nHe said—"', 18), { from: 17, to: 18, text: '“' });
  assert.deepEqual(keystrokeReplacement("‘Don’t—'", 8), { from: 7, to: 8, text: '’' });
});

test('a paragraph that runs over several source lines keeps its open quotation', () => {
  assert.equal(convertMarkdownTypography('"I thought\nyou knew--"\n\nShe said--"no."').text, '“I thought\nyou knew—”\n\nShe said—“no.”');
});
