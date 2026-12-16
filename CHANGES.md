# What's new in PicoMarQ

The changes in each version, newest first. This list is also in the program: Help > What's New.

## 1.8.0

**Fold a section.** Click the caret beside a heading in the text or in the Outline. Nested headings keep their own folded state. Find opens the section containing a match. Saving, printing and the word count include the entire document.

**Open a panel on either side.** Click the small arrow at an edge. Both panels can be open together. Each has four views.

- **Outline** follows the current heading. Click a title to go there.
- **Control Panel** gives you formatting, table, editing and file commands. Move groups up or down with the arrows, or click a group title to fold it.
- **Markdown Source** previews the text as you write. Copy from the preview or choose **Edit source** to work in the full editor.
- **Styles** previews paragraph and character formatting. Click a style to apply it.

**Place the toolbar.** Choose **Off**, **Left**, **Centered** or **Right** in **Edit > Settings > Layout**. The button next to the zoom percentage restores the toolbar where you left it.

The panels, folding and toolbar controls belong to Markdown windows. Plain text retains its own font settings and literal typing.

**Four themes** ship in the Themes folder. Choose **Load Theme** in **Settings > Appearance** to try default, desert, neon or ocean. Updating leaves your current appearance in place.

## 1.7.1

**A corrected editing library.** PicoMarQ is built on a library for editing text (ProseMirror). A flaw was found in the way that library reads a pasted passage: a passage prepared for the purpose, copied from a web page and pasted, could make a script run in the window it was pasted into. The library's authors corrected it, and PicoMarQ now uses the corrected version (prosemirror-view 1.42.4, with prosemirror-model 1.25.11, which it needs).

No way of using the flaw against PicoMarQ is known: its window refuses to run any script that is not part of the program. The update removes the weak spot all the same.

**Nothing else changes.** A paste gives what it gave in 1.7.0. The newer library also began to apply the style sheet that comes inside a pasted passage. Word sends one with everything it copies, and it underlines links: every link pasted from Word would have arrived underlined as well as linked, and a heading whose style is bold would have arrived with bold marks around it. PicoMarQ leaves those style sheets out and reads the formatting the passage itself carries, as before.

## 1.7.0

### New

**Format and Insert menus.** Every formatting command is now in a menu as well as on the toolbar, with its keys shown beside it: Format (Alt+O) for bold, italic, headings, lists, quotations, tables and pictures; Insert (Alt+I) for links, pictures, tables, rules, footnotes, code, formulas and diagrams. A check mark shows what is switched on where the caret is. Text windows do not have these menus.

**Help.** Help now holds a User Guide (F1), the Keyboard Shortcuts, What's New, and the License Notices, each to read in the program. In a text window, the parts that apply to Markdown documents only are shown in gray.

**Pictures can be linked.** Adding a picture asks whether to link it or embed it. A linked picture stays a file of its own, in a folder named “pictures” beside the document, and the document stays small; an embedded picture is inside the document, as before. Tick “Do this every time” to stop being asked, or choose in Settings > Writing > Pictures. Pasted pictures get the same choice. Format > Pictures can embed every linked picture or move every embedded picture out to files, each in one step that Ctrl+Z takes back. File > Save a Copy with Pictures Embedded saves a second file that holds its pictures, to send to someone, and leaves your document linked. Save As into another folder offers to copy the linked pictures along.

**Drop a file on the window to open it.** A document opens in a window of its own. A picture dropped on a Markdown document goes into the text where you drop it.

**Outline.** View > Outline (Ctrl+Shift+O) lists the document's headings beside the text. Click one to go to it; the heading you are writing under is marked.

**Footnotes.** Insert > Footnote (Ctrl+Alt+F) puts the next number at the caret, adds its line at the end of the document and puts the caret there for the note. The same keys on the note's line go back to the text.

**Find: Match case and Whole word.** Two buttons in the Find bar. Replace and Replace All follow them.

**Page numbers on printouts,** at the foot of each page. Settings > Layout turns them off.

**En dash.** Two hyphens between numbers give the shorter dash: 12--15 becomes 12–15. Two hyphens in the Find box find it too.

### Changed

**The toolbar stays in Markdown Source.** The commands that work on formatted text are gray there; Save, Find, Undo and the others work. Bold and Italic put the Markdown marks around the selection. (Before, the whole toolbar disappeared.)

**A toolbar wider than the window continues on a second row.** (Before, the buttons that did not fit were out of reach.)

**Every tooltip shows the command's keys,** and command names are written the same way throughout.

**Settings are in five groups:** Appearance, Typography, Layout, Writing and Startup. Smart Typography moved from Typography to Writing, and Typography's Reset no longer changes it.

**Zoom.** Ctrl+Plus, Ctrl+Minus, the mouse wheel and the buttons in Settings all move ten percent at a time. A click on the percentage at the bottom right opens a list of sizes. (Before, it opened Settings.)

**The Find bar is a strip of its own above the text.** (Before, it lay over the top right corner of the text and covered what it had found there.)

**Smart Typography can be switched from the Edit menu:** Smart Typography While Typing.

**START-HERE.txt is short now.** The history of changes is in CHANGES.md, the instructions are in the User Guide.

Insert Footnote, the two picture commands, Outline and User Guide can be put on the toolbar with View > Customize Toolbar; the Full layout has them. Closing the last text window with Ctrl+W leaves a blank text document (before, a Markdown one). Customize Toolbar has one way out without saving, Cancel (before, also Close). The Find box reads “Find…” (before, “Find in note...”).

### Fixed

**Saving no longer damages footnotes, citations and comments.** After any edit in the formatted view, a save used to put backslashes into footnotes (`[^1]`) and citations (`[@key]`), and to drop comments (`<!-- … -->`) and the tags `<sup>`, `<sub>` and `<mark>`. They are now saved as written. Comments are shown in gray.

**Tab stays in the text.** Outside lists and tables, Tab used to take the caret out of the text to the zoom button, where the next Space opened Settings. Now Tab does nothing there, indents code in a code block, and types a tab in a text file and in Markdown Source.

**Ctrl+Z outside the text leaves the document alone.** In Settings, in the empty Find box and in the link box, Ctrl+Z used to undo the last change in the document, in Settings without the document being on screen. Undo now belongs to the box the caret is in.

**Replace can be undone in Markdown Source and in text files.** Replace and Replace All used to be impossible to undo there, and emptied the undo history. Each is now one step that Ctrl+Z takes back.

**Paste keeps bold, italics and links.** A passage copied from a word processor or a web page lost them if it had a numbered list or a line starting with a dash, an asterisk or “>”. Lists copied from Word arrive as lists.

**Markdown files get the care text files got in 1.6.1.** A Markdown file in Windows-1252 or UTF-16 opens with its accents and quotes, and is saved in its own encoding with its own line endings. (Before, accents became “�”, UTF-16 was unreadable, and Windows line endings were replaced.) A file that is not text, opened through “All files”, is refused instead of being shown as symbols and overwritten by Save.

**Printing.** A paragraph that does not fit on the page continues on the next (before, it moved there whole, leaving white space). The printout uses the type size from Settings, whatever the zoom. Dark mode no longer prints black margins.

**Links.** Typing after a link no longer joins the link. An e-mail address typed into the link box becomes a mail link (before, a web address that led nowhere), and the name of another document, such as chapter2.md, stays what it is; Ctrl+click opens it in PicoMarQ. “notes.md” typed in the text is no longer turned into a web link.

**Smart quotes.** ’90s, ’tis, ’em and rock ’n’ roll get apostrophes (before, opening quotes). A quote after a dash closes the quotation: “I thought—” (before, it opened one).

**Find.** A search for spaces finds them (before, it found nothing).

**A recent file that has moved** is said to be gone, by name, and leaves the Open Recent list (before, an “ENOENT” message, and it stayed).

**Paragraphs wrapped by another program** are one paragraph each (before, every line break stayed in the text).

**Smaller things.** The word count takes a hyphenated word as one word. “Open with” works on a file whose name does not end in .md, .markdown or .txt (before, a blank window). A file that ends in a list or a picture no longer gets a line holding one space. Apply Smart Typography has an icon of its own (before, the blockquote's). Heading 5 and Heading 6 look different from each other.

## 1.6.1

Open older Windows text files directly from Explorer or File > Open. PicoMarQ recognizes Windows-1252 (Western Windows text), UTF-8 and both byte orders of UTF-16. A byte-order mark identifies UTF-16. Files with a clear alternating null-byte pattern also open without a mark.

Save keeps the original encoding and line-ending convention. If an edit makes an unmarked UTF-16 file ambiguous, PicoMarQ adds a byte-order mark. If you type a character that Windows-1252 cannot store, choose Save in UTF-8 to keep every character. To keep a separate copy, choose Cancel, then File > Save As and enter a new filename. New text files use UTF-8.

## 1.6.0

File Explorer shows the red MD document icon for associated Markdown files and the blue TXT icon for associated plain-text files. The editor title bar shows a red M and arrow for Markdown and a blue M and arrow for text. Save As and Convert to Markdown update the icon in the same window.

Plain-text windows have only Zoom In, Zoom Out and Actual Size in View. Markdown windows also offer Customize Toolbar and Markdown Source.

The built-in Markdown toolbar starts with Save and Open. It has 14 buttons and five separators, with Find directly after the last separator. An existing custom layout takes precedence. To use the new toolbar, go to View > Customize Toolbar… in a Markdown window, choose Reset to default, then Apply.

## 1.5.1

Choose File > Convert to Markdown… in a plain-text window. For a saved .txt, PicoMarQ suggests a .md file in the same folder, copies your current text including unsaved edits, and opens the formatted editor in the same window. The original .txt stays on disk. An untitled scratchpad switches immediately and asks for a filename when you first save.

View > Markdown Source (Ctrl+Shift+M) uses the included IBM Plex Mono font. The formatted editor and plain-text windows use their own Typography settings.

## 1.5.0

Edit > Settings > Typography has a Markdown section and a Plain Text section. The section for your current document opens first. Each has its own font, size in pixels, line spacing, weight, preview and reset button. Both offer installed fonts and IBM Plex Mono, which is included with PicoMarQ. Plain text starts at 14 px in IBM Plex Mono Regular. Smart Typography is available in Markdown. Typing and replacing punctuation in .txt is literal.

Ctrl+N and File > New open another document of the same type. The next File menu item opens the other type. The top editing inset is now 16 px. New saved themes include both typography profiles. An older theme supplies the Markdown profile only.

## 1.4.0

View > Customize Toolbar (or right-click the toolbar) opens a command chooser. Version 1.4.0 introduced a 14-button toolbar. Add commands, reorder by dragging or movement buttons, and add separators or flexible spaces. Choose a preset or load/save a portable .toolbar.json file. Apply saves changes for all windows. Cancel leaves the current layout unchanged.

File > New Plain Text creates a literal text document. File > Open includes .txt files. File > Save As offers Markdown and plain text. In a .txt file, Markdown syntax is literal and automatic smart typography is disabled. Save As from Markdown to .txt writes the Markdown source, not stripped prose. Version 1.4.0 supported UTF-8 and preserved existing UTF-8 signatures and CRLF line endings. Version 1.6.1 adds more encodings. Edited files with mixed line endings are normalized.

## 1.3.4

Updated the Electron runtime to 44.11.5.

## 1.3.3

Undo can no longer empty a document. Before, Ctrl+Z in a file you had just opened, or pressed once more than you had made changes, took out the whole text (Ctrl+Y brought it back), and saving at that moment saved an empty file. Undo now stops at the text the file was opened with.

Red lines stay put in long paragraphs. Before, in a paragraph of more than about 170 words, typing an apostrophe, a quotation mark, two hyphens or three periods removed the red lines farther than about 85 words from the cursor; so did Bold, Italic, Undo and Enter. Typing no longer costs any red line. After Bold, Italic, Undo or Enter, a red line that goes missing is back in a second or two, and the other red lines do not blink.

Find understands Smart Typography. A straight apostrophe or quotation mark typed in the Find box also finds the curly ones, two hyphens also find an em dash, and three periods also find an ellipsis. A curly quote, an em dash or an ellipsis pasted into the Find box finds only itself. Find also finds a phrase when part of it is italic, bold or a link.

Replace follows Smart Typography. When Smart Typography is on, text put in by Replace gets curly quotes, em dashes and ellipses as if you had typed it there. When it is off, and inside code, the text goes in exactly as typed.

Replace All replaces everything. Before, it replaced at most 500 matches at a time. Find still lists and steps through at most 500 matches; when there are more, the count reads "1/500+".

Pictures on other computers are not loaded. A picture whose address points to a shared folder on another computer is no longer fetched, because asking for it makes Windows sign in to that computer. Pictures next to the document, anywhere else on this computer (a mapped drive letter included) and on the web load as before. A document that itself lives in a shared folder still shows the pictures from that computer.

## 1.3.2

Find no longer takes away the red spelling lines. Before, every paragraph in which Find highlighted a match lost its red lines, and they stayed away after Find was closed. Now the red lines stay where they are while you search and after you close Find. The highlights look as they did.

Text put in by Replace and Replace All is now checked for spelling. The check runs when you go back to the text (Esc, or a click in the document): the red lines disappear for about a second and come back, as they do after a paste. Until then, a paragraph that Replace changed shows no red lines.

That check is also more dependable. After a paste, Ignore All, or Clear Custom Dictionary, most red lines sometimes stayed away until the mouse moved; this happened mainly while text was selected. They now come back on their own.

## 1.3.1

Ignore All: right-click a word with a red line under it and choose Ignore All, just above Add to Dictionary. Every occurrence of that word in the document loses its red line, including ones you type later. It lasts until you close the document or exit PicoMarQ; nothing is written into the .md file or the dictionary. For a word you will keep using, choose Add to Dictionary instead. (Spelling is checked in the formatted view only.)

When you choose Ignore All, the other red lines disappear for about a second and come back, as they do after a paste. The same can happen a second after you type an ignored word in a long paragraph (more than about 150 words), or after Undo. In a book-length document, a word that occurs thousands of times is better added to the dictionary: thousands of ignored words make typing slower.

Settings > Spelling > Clear Custom Dictionary... removes every word you added with Add to Dictionary. It lists the words and asks first; Cancel is the default. The words are then marked as misspelled again. This cannot be undone. On Windows, a word you add may also be kept in Windows' own spelling dictionary; clearing removes it from there too.

Help > About PicoMarQ (Alt+H opens Help) shows the version and that PicoMarQ is based on Scratch by Eric Li, with buttons that open PicoMarQ's page and Scratch's page on GitHub.

## 1.3

Word count of a selection: when text is selected, the word count at the bottom right reads "56 of 1,234 words": the words in the selection, then the whole document. With nothing selected it reads "1,234 words" as before. It follows the selection as you drag or extend it, in both views, and counts selected table cells. A partly selected word counts as a word. Selecting everything (Ctrl+A) gives the document's count.

Settings > Typography: the size box is now labeled Point Size (12-24). It works as before.

## 1.2.7

Spelling: opened files and pasted text are now spell-checked, not only what you type, and spelling is always US English. After a paste the whole document is rechecked, so other red underlines disappear for about a second (a few seconds in very long documents) and come back.

Settings > Typography > Point Size (12-24): you can type a size. A size from 12 to 24 takes effect as you type it; a number outside that range moves to 12 or 24 when you press Enter or leave the box. The Up and Down arrow keys still work. Custom Width (under Page Width) works the same way.

Settings > Saved Themes > Restore Default Theme... asks first, then returns colors (Light and Dark), typography, and User Interface settings to PicoMarQ's defaults. Light or Dark, Startup, Smart Typography, your documents, and saved theme files are not changed. Use Save Theme first if you want to keep your current look.
