# PicoMarQ keyboard shortcuts

Windows keys are shown. On a Mac, read Cmd for Ctrl and Option for Alt.

A Markdown document has two views: the **formatted view** (the normal writing view) and **Markdown Source** (the text of the file with its Markdown marks). A plain text file has one view and no formatting.

The sections headed **Markdown documents** do not apply to a text file. When you read this list from a text window (Help > Keyboard Shortcuts), they are shown in gray.

## Files and windows

| Keys | What it does |
| --- | --- |
| Ctrl+N | New document of the same kind in another window |
| Ctrl+O | Open files, each in a window of its own (several can be selected at once) |
| Ctrl+S | Save (asks for a name the first time) |
| F12 | Save As |
| Ctrl+W | Close the document. Closing the last one leaves a blank document. (Asks about unsaved changes.) |
| Ctrl+P | Print |
| Alt+F4 | Close the window |
| Ctrl+Shift+Q | Exit (asks about every unsaved document) |
| Ctrl+, | Settings |
| Esc | Leave Settings |
| F1 | User Guide |
| Alt+F, Alt+E, Alt+V, Alt+H | Open the File, Edit, View or Help menu |

You can also open files by dropping them on a PicoMarQ window.

## Editing, finding and zoom

| Keys | What it does |
| --- | --- |
| Ctrl+Z | Undo, in the place the caret is in: the text, the Find bar, or a box in Settings |
| Ctrl+Y | Redo (Ctrl+Shift+Z also redoes in the formatted view) |
| Ctrl+X, Ctrl+C, Ctrl+V | Cut, copy, paste |
| Ctrl+A | Select all |
| Ctrl+F | Find (opens the Find bar, or puts the caret back in it) |
| Ctrl+H | Replace |
| Ctrl+Plus (also Ctrl+=) | Zoom in ten percent. Zoom changes the text only. |
| Ctrl+Minus | Zoom out ten percent |
| Ctrl+0 | Back to 100% |
| Ctrl+mouse wheel | Zoom in and out |
| Tab | In a text file and in Markdown Source: types a tab |

### In the Find bar

| Where | Keys | What it does |
| --- | --- | --- |
| Find box | Enter | Next match |
| Find box | Shift+Enter | Previous match |
| Replace box | Enter | Replace this match |
| Replace box | Ctrl+Enter | Replace all |
| Either box | Esc | Close the Find bar |

Match case and Whole word are buttons in the Find bar.

<!-- markdown-only -->

## Views (Markdown documents)

| Keys | What it does |
| --- | --- |
| Ctrl+Shift+M | Switch between the formatted view and Markdown Source |
| Ctrl+Shift+O | Show or hide the Outline panel |
| Alt+I, Alt+O | Open the Insert or Format menu |

## Formatting (Markdown documents, formatted view)

| Keys | What it does |
| --- | --- |
| Ctrl+B | Bold (in Markdown Source: puts `**` around the selection) |
| Ctrl+I | Italic (in Markdown Source: puts `*` around the selection) |
| Ctrl+U | Underline (saved as `<u>…</u>`, since Markdown has no underline of its own) |
| Ctrl+Shift+S | Strikethrough |
| Ctrl+E | Inline code |
| Ctrl+Alt+1 to Ctrl+Alt+6 | Heading 1 to Heading 6 (press again for normal text) |
| Ctrl+Alt+0 | Normal paragraph |
| Ctrl+Shift+B | Blockquote |
| Ctrl+Shift+8 | Bullet list |
| Ctrl+Shift+7 | Numbered list |
| Ctrl+Shift+9 | Task list (checkboxes) |
| Shift+Enter or Ctrl+Enter | Line break inside a paragraph |
| Backspace, right after an automatic change | Takes the change back and gives you what you typed (a heading made from `# `, a curly quote, a dash) |

## Inserting (Markdown documents, formatted view)

| Keys | What it does |
| --- | --- |
| Ctrl+K | Add a link to the selected text, or change the link the caret is in |
| Ctrl+Alt+F | Insert a footnote. On a footnote's own line: go back to its place in the text. |
| Ctrl+Alt+C | Code block |

Picture, Table, Horizontal Rule, Math Formula and Mermaid Diagram are in the Insert menu.

## Lists, tables and code (Markdown documents, formatted view)

| Where | Keys | What it does |
| --- | --- | --- |
| List item | Enter | New item. Enter on an empty item ends the list. |
| List item | Tab | Move the item in one level |
| List item | Shift+Tab | Move the item out one level |
| List item | Backspace at the start | Take the item out of the list |
| Table | Tab | Next cell. In the last cell: a new row. |
| Table | Shift+Tab | Previous cell |
| Table | Backspace or Delete with every cell selected | Delete the table |
| Code block | Tab, Shift+Tab | Move the line or the selected lines in or out by two spaces |
| Code block | Enter three times at the end | Leave the code block |
| Code block | Down arrow on the last line | Leave the code block |
| Math block (selected) | Enter or Space | Open the formula editor |
| Anywhere else | Tab | Nothing. The caret stays in the text. |

## Typing that formats (Markdown documents, formatted view)

These are things the editor does as you type. Backspace right afterward takes each one back.

**At the start of a line, followed by a space:**

| You type | You get |
| --- | --- |
| `#` to `######` | Heading 1 to Heading 6 |
| `-`, `*` or `+` | Bullet list |
| `1.` | Numbered list |
| `>` | Blockquote |
| `[ ]` or `[x]` | Task list item (unchecked or checked) |

Also at the start of a line: three hyphens make a horizontal rule, three backticks and Enter start a code block, and a formula between double dollar signs on a line of its own becomes a math block.

**Anywhere in a line:**

| You type | You get |
| --- | --- |
| `**bold**` or `__bold__` | **bold** |
| `*italic*` or `_italic_` | *italic* |
| `~~struck~~` | ~~struck~~ |
| text between backticks | inline code |
| `[text](address)` | a link |
| a web address and a space | a link |

**Smart Typography** (Edit > Smart Typography While Typing; on by default), in both views of a Markdown document:

| You type | You get |
| --- | --- |
| `"` and `'` | Curly quotes and apostrophes, opening or closing as the place requires. After a dash, a quote closes an open quotation. |
| `'90s`, `'tis`, `'em`, `rock 'n' roll` | An apostrophe, not an opening quote: ’90s, ’tis, ’em, rock ’n’ roll |
| Two hyphens | An em dash (—). A third hyphen gives the three hyphens back, so a horizontal rule can still be typed. |
| Two hyphens between numbers (`12--15`) | An en dash (12–15) |
| Three periods | An ellipsis (…) |

Edit > Apply Smart Typography converts a whole document in one step.

## Link box and formula editor (Markdown documents)

| Where | Keys | What it does |
| --- | --- | --- |
| Link box | Enter | Apply the link |
| Link box | Esc | Cancel |
| Formula editor | Ctrl+Enter | Apply the formula |
| Formula editor | Esc | Cancel |

<!-- /markdown-only -->

## Menus

| Where | Keys | What it does |
| --- | --- | --- |
| A menu name has the focus | Down arrow | Open the menu |
| A menu name has the focus | Left or Right arrow | Go to the next menu name |

## Mouse

| Action | What it does |
| --- | --- |
| Right-click | Spelling suggestions for the word under the pointer, Ignore All (in this document, until it is closed), Add to Dictionary, and Cut, Copy and Paste. In a Markdown document also Bold and Italic, and the table commands when the caret is in a table. |
| Ctrl+mouse wheel | Zoom |
| Click the percentage at the bottom right | Choose a zoom level |
| Drop a file on the window | Open it in a window of its own. A picture dropped on a Markdown document goes into the text. |
| Ctrl+click on a link (Markdown documents) | Open it: a web page in your browser, a Markdown or text file in PicoMarQ. A plain click places the caret. |
| Click a heading caret in the document or Outline (Markdown) | Fold or expand that section |
| Click the left or right edge caret (Markdown) | Show or hide that panel |
| Drag a panel’s inside border (Markdown) | Adjust its width |
| Click the button beside the zoom percentage (Markdown) | Hide the toolbar or restore its last alignment |
| Right-click the toolbar (Markdown documents) | Customize Toolbar |
| Double-click a page-edge handle (Markdown documents) | Page Width back to Full |
