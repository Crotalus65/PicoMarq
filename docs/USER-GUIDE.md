# PicoMarQ User Guide

PicoMarQ is a writing program for Markdown and plain text files. Every document has a window of its own, and nothing is written to your file until you save.

This guide is also in the program: **Help > User Guide** (F1).

## Two kinds of document

**Markdown** (a file named `.md` or `.markdown`) is what PicoMarQ is made for. You write in the *formatted view*: a heading looks like a heading, bold is bold, a list is a list. The file itself is ordinary text in which a few marks stand for the formatting (`# Heading`, `**bold**`), so any program can open it. **View > Markdown Source** (Ctrl+Shift+M) shows those marks.

**Plain text** (a file named `.txt`) is exactly what you type and nothing else. There is no formatting, and no toolbar. The title bar shows a blue M for a text file and a red M for Markdown.

Many commands format text, so they belong to Markdown documents and do nothing in a text file. In this guide those parts are headed **Markdown documents**. When you read the guide from a text window, they are shown in gray.

## Files

| To | Do this |
| --- | --- |
| Start a new document | **File > New** (Ctrl+N) opens another document of the same kind. The item below it starts the other kind. |
| Open a file | **File > Open** (Ctrl+O). You can pick several. Or drop files on a PicoMarQ window. |
| Open a recent file | **File > Open Recent** |
| Save | **File > Save** (Ctrl+S). The first time, PicoMarQ asks for a name. |
| Save under another name | **File > Save As** (F12) |
| Go back to the saved file | **File > Revert to Saved**. PicoMarQ asks first. |
| Close a document | **File > Close Window** (Ctrl+W). Closing the last one leaves a blank document. |
| Leave PicoMarQ | **File > Exit** (Ctrl+Shift+Q), or close the last window with the X. |

Each document opens in its own window. Opening a file that is already open brings its window to the front.

**Unsaved work is kept.** PicoMarQ keeps a recovery copy of every open document, apart from your files. If the program or the computer stops unexpectedly, the documents come back with their unsaved changes the next time you start. Whether saved documents are reopened at startup is your choice: **Settings > Startup**.

**Other programs' files.** PicoMarQ opens text written in UTF-8, UTF-16 and Windows-1252 (older Windows text), in Markdown and text files alike, and saves a file the way it found it: same encoding, same kind of line endings. New files are UTF-8. If you type a character the file's encoding cannot hold, PicoMarQ offers to save in UTF-8. A file that is not text (a Word document, a picture) is refused with a message, and is never written over.

**From text to Markdown.** In a text window, **File > Convert to Markdown** makes a Markdown document of the text. Every line of the text file becomes a paragraph. The `.txt` file stays as it is.

## Writing

<!-- markdown-only -->

### Formatting (Markdown documents)

Use the **Format** and **Insert** menus, the toolbar, the side panels or keyboard shortcuts to format your work. The keys are listed in **Help > Keyboard Shortcuts** and in each tooltip and menu.

- **Format** holds Bold, Italic, Underline, Strikethrough and Inline Code; headings; lists; Blockquote; the table commands; the picture commands; Remove Link; and Clear Formatting.
- **Insert** holds Link, Picture, Table, Horizontal Rule, Footnote, Code Block, Math Formula and Mermaid Diagram.
- The **toolbar** holds the commands you choose. Right-click it, or use **View > Customize Toolbar**, to add, remove and arrange buttons. Buttons wrap to another row when necessary. In **Edit > Settings > Layout > Toolbar**, choose **Off**, **Left**, **Centered** or **Right**. The small toolbar button beside the zoom percentage hides the toolbar or restores its last position. You can still use **View > Customize Toolbar** when it is hidden.

You can also type the Markdown marks themselves. `# ` at the start of a line makes a heading, `- ` a bullet list, `1. ` a numbered list, `> ` a quotation, and `**word**` makes a word bold. Backspace right after such a change gives back what you typed.

**The Tab key** moves a list item in one level (Shift+Tab moves it out), steps from cell to cell in a table, and moves the lines of a code block in. Anywhere else in the text it does nothing: it never carries the caret out of your text.

### Links (Markdown documents)

Select the words and choose **Insert > Link** (Ctrl+K), then type the address.

- A web address: `example.com` is stored as `https://example.com`.
- An e-mail address: `name@example.com` becomes a link that starts a message.
- Another document: `chapter2.md` or `notes/outline.md`, counted from the folder this document is in.

Ctrl+click follows a link. A web page opens in your browser. A Markdown or text file opens in a PicoMarQ window.

A web address typed in the text turns into a link when you type the space after it. A file name such as `notes.md` stays a word. Typing at the end of a link writes ordinary text after it.

### Footnotes (Markdown documents)

**Insert > Footnote** (Ctrl+Alt+F) puts the next number at the caret, written `[^1]`, adds the line `[^1]: ` at the end of the document, and places the caret there so you can type the note. Press Ctrl+Alt+F again on the note's line to go back to where you were in the text.

Footnotes are saved exactly as written, in the form Pandoc and most Markdown programs read.

### Tables (Markdown documents)

**Insert > Table** makes a table with a header row. Tab goes to the next cell, and in the last cell adds a row. **Format > Table** adds and deletes rows and columns.

### Pictures (Markdown documents)

A picture can be in a document in two ways.

- **Linked.** The picture stays a file of its own, and the document says where it is. The document stays small, and every Markdown program shows the picture. PicoMarQ copies the picture into a folder named `pictures` beside your document, so the document and its pictures can be moved or sent together. (A picture that is already in the document's folder is linked where it is.)
- **Embedded.** The picture is inside the document. One file holds everything, but it grows by more than the picture's size, and its Markdown source shows the picture as a very long run of letters.

**Insert > Picture** asks which you want. Tick *Do this every time* to stop being asked, or set it in **Settings > Writing > Pictures**. You can also paste a picture, or drop a picture file on the text.

A document that has not been saved yet has no folder, so a picture can only be embedded in it. Save the document first if you want to link.

Later you can change your mind:

| Command | What it does |
| --- | --- |
| **Format > Pictures > Embed Linked Pictures** | Puts every linked picture file inside the document. |
| **Format > Pictures > Move Embedded Pictures to Files** | Writes every embedded picture into the `pictures` folder and links it. |
| **File > Save a Copy with Pictures Embedded** | Saves a second file that holds its pictures, to send to someone. Your document stays linked. |

Each of the first two is one step that Ctrl+Z takes back. Pictures on the web stay links.

When you use **Save As** to put a document with linked pictures in another folder, PicoMarQ offers to copy the pictures along.

### Smart Typography (Markdown documents)

As you type, PicoMarQ turns:

| You type | You get |
| --- | --- |
| `"quoted"` and `'quoted'` | “quoted” and ‘quoted’ |
| `it's`, `the '90s`, `'tis`, `rock 'n' roll` | it’s, the ’90s, ’tis, rock ’n’ roll |
| two hyphens `--` | an em dash — |
| two hyphens between numbers, `12--15` | an en dash, 12–15 |
| three periods `...` | an ellipsis … |

Backspace right after a change gives back what you typed. Nothing is changed inside code.

**Edit > Smart Typography While Typing** turns this on and off. **Edit > Apply Smart Typography** converts a whole document in one step.

### What is kept as you wrote it (Markdown documents)

PicoMarQ saves these the way they are written, without changing them: footnotes (`[^1]`), citations (`[@smith2020]`), comments (`<!-- a note to yourself -->`, shown in gray and left out when printing), and the tags `<sup>`, `<sub>`, `<mark>` and `<u>`.

In Markdown, lines that follow one another without an empty line between them are one paragraph. A paragraph that another program wrapped into several lines is shown, and saved, as one paragraph.

### Markdown Source (Markdown documents)

**View > Markdown Source** (Ctrl+Shift+M) shows the file's text with its marks, and the same command goes back. If the toolbar is visible, commands that require formatted text turn gray. Bold and Italic put the Markdown marks around the selection. Tab types a tab.

### Folding a section

In the formatted view, click the caret beside a heading to hide everything up to the next heading of the same or higher rank. For example, folding Heading 2 also hides the Heading 3 sections beneath it. Click again to open it. All six levels work. An empty section has no caret.

Folding a parent preserves the folds inside it. The Outline and the text fold together. Find opens a section when it reaches a match. If a deletion would reach into hidden text, PicoMarQ opens it first so you can check the passage and repeat the edit.

Folds last while you work in the document. They do not change the file, the undo history or the word count. Saving and printing include all the text.

### Side panels

Click the caret halfway down the left or right edge. Drag a panel’s inside border to resize it. Use the edge caret or the close button to hide the panel. PicoMarQ remembers the views, widths and open panels. A narrow window can temporarily show just the last panel you used. Widen the window to see both again.

Each panel has four tabs. If you choose a view that is already open on the other side, the panels trade views.

- **Outline** (View > Outline, Ctrl+Shift+O) shows the headings and marks the current one. Click the wording to jump to the heading. Click its caret to fold or open the section. In the editable Markdown source, the Outline navigates by heading line.
- **Control Panel** groups commands under Text, Special formatting, Tables, Editing, and File and appearance. Hover over a button for its name and shortcut. Click a group title to close or reopen it. The up and down arrows move the group. The arrangement is saved. Outside a table, only **Insert Table** is available in Tables. Select the table dimensions on its grid.
- **Markdown Source** shows a read-only copy that follows your edits. Select and copy text directly. Scrolling either pane moves the other to the same proportion of the document. Choose **Edit source** or press Ctrl+Shift+M to switch the main editor to source. Choose **Formatted view** to return.
- **Styles** shows how the built-in paragraph and character styles look. Put the cursor in a paragraph or select some words and click a style. Active formatting is highlighted.

<!-- /markdown-only -->

### Text files

In a text file every key types what it says. Tab types a tab. Quotes, hyphens and periods stay as typed.

## Find and Replace

**Edit > Find** (Ctrl+F) opens the Find bar above the text; **Edit > Replace** (Ctrl+H) opens it with the Replace line. Enter goes to the next match and Shift+Enter to the one before. Esc closes the bar.

- **Match case** finds capital and small letters only as you typed them.
- **Whole word** leaves out matches inside longer words: *cat* but not *concatenate*.
- In a Markdown document, a straight quote or apostrophe also finds the curly ones, two hyphens also find a dash, and three periods also find an ellipsis. Text put in by Replace gets curly quotes and dashes when Smart Typography is on. In a text file everything is found and replaced exactly as typed.
- **Replace All** (Ctrl+Enter in the Replace line) changes every match in one step, which Ctrl+Z takes back.

## Undo

Ctrl+Z takes back the last change and Ctrl+Y brings it back. They belong to the place the caret is in: in the Find bar or in a box in Settings they undo your typing there, and leave the document alone.

## Spelling

Words that are not in the US English dictionary get a red line. Right-click one for suggestions, **Ignore All** (for this document, until you close it) or **Add to Dictionary**. Spelling is checked in the formatted view and in text files, not in Markdown Source. **Settings > Writing > Spelling** can empty your dictionary.

## Printing

**File > Print** (Ctrl+P) prints the document in black on white, whatever colors are on the screen. A Markdown document prints in the font and size set in Settings, whatever the zoom; a text file prints in a typewriter font. Long paragraphs run on from one page to the next. Pages are numbered at the foot; **Settings > Layout** turns the numbers off.

## Zoom

Ctrl+Plus and Ctrl+Minus make the text larger and smaller, ten percent at a time; Ctrl+0 goes back to 100%. Ctrl with the mouse wheel does the same. Click the percentage at the bottom right for a list of sizes. Zoom changes the text only; menus and icons keep their size.

## Settings

**Edit > Settings** (Ctrl+,). Esc goes back to the document.

| Group | What is there |
| --- | --- |
| **Appearance** | Light or Dark, the colors of each, and saved themes: **Save Theme** writes the whole look to a file, **Load Theme** reads one, **Restore Default Theme** goes back to PicoMarQ's own. |
| **Typography** | Font, size, line spacing and weight, set separately for Markdown and for plain text. |
| **Layout** | Page width, text zoom, toolbar position in Markdown windows, icon size and page numbers on printouts. |
| **Writing** | Smart Typography, what happens when you add a picture, and the spelling dictionary. |
| **Startup** | Whether PicoMarQ reopens the last session's documents or starts with a blank one. |

**Try a theme.** In **Appearance > Saved Themes**, choose **Load Theme**. The **Themes** folder beside PicoMarQ.exe includes **default**, **desert**, **neon** and **ocean**. Save your own theme first if you want to switch back. The supplied default theme uses Open Sans and desert uses Noto Serif. If a named font is missing, PicoMarQ uses its fallback font. **Restore Default Theme** returns to the built-in appearance.

On Windows, **File associations** (at the top of Settings) lets you make PicoMarQ the program that opens `.md` and `.txt` files.

## Help

| Help menu | |
| --- | --- |
| **User Guide** (F1) | This guide. |
| **Keyboard Shortcuts** | Every key. |
| **What's New** | The changes in each version. |
| **License Notices** | The licenses of PicoMarQ and of the software it is built on. |
| **About PicoMarQ** | The version. |
