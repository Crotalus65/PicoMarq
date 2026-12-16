# PicoMarQ 1.8.0

**Website:** https://crotalus65.github.io/PicoMarq/ — what the program is, screenshots, and the download.

A Markdown editor for writers of prose, for Windows 10 and 11 (64-bit). You see formatted text as you type, and your work is saved as a plain `.md` file that any other program can read. It has a spelling checker, a live word count, smart quotes and dashes, footnotes, a heading outline, Find and Replace, and themes, and it leaves out the file trees, tags and AI that most Markdown editors are built around.

![PicoMarQ with a short story open; the quotation is selected and the status bar reads 11 of 208 words](site/screenshot.png)

## Download

This source builds the portable Windows x64 edition. The checks for this version are recorded in [VALIDATION.md](VALIDATION.md).

**[Download the latest release](https://github.com/Crotalus65/PicoMarq/releases/latest)** and pick `PicoMarQ-Windows-x64-<version>.zip`. The archive is about 156 MB because it carries its own runtime; nothing else needs to be installed.

1. Extract the whole archive to a folder you can write to.
2. Open the extracted `PicoMarQ` folder and run `PicoMarQ.exe`.
3. The program is not code-signed, so Windows SmartScreen may show "Windows protected your PC" the first time. Choose **More info**, then **Run anyway**.

Each release page lists SHA-256 checksums and offers the matching source archive. `START-HERE.txt` in the download says how to start and how to update. The instructions are in the program under **Help** and in three files that come with it: [docs/USER-GUIDE.md](docs/USER-GUIDE.md), [docs/KEYBOARD-SHORTCUTS.md](docs/KEYBOARD-SHORTCUTS.md) and [CHANGES.md](CHANGES.md), the list of what each version changed.

## Windows file associations

Launch the extracted app once. In **Edit > Settings > File associations…**, choose **PicoMarq** for either or both extensions. Explorer uses the red MD or blue TXT document icon for the selected type. The application keeps the existing per-type identifiers from File Types 1.x, adopts those selections and registers the portable executable’s current location. After launching 1.6, you can discard the standalone helper. The title bar uses the red M-and-arrow for Markdown and a matching blue one for plain text.

## What it does

- **Two views of one file.** Write in the formatted view with headings, italics, bold, quotations, lists, task lists, links, pictures, tables, footnotes, math and diagrams. Press `Ctrl+Shift+M` to see the Markdown source in bundled IBM Plex Mono. The toolbar stays in both views.
- **Menus, toolbar and keys.** Every formatting command is in the Format or Insert menu with its keys beside it, and on the toolbar if you want it there. View > Customize Toolbar (or a right-click on the toolbar) opens a command chooser with drag-to-reorder, separators, flexible space, presets and portable JSON import and export. A toolbar wider than the window continues on a second row.
- **Pictures, linked or embedded.** Adding a picture asks which. A linked picture is copied into a `pictures` folder beside the document and the document stays small; an embedded picture is inside the document. Format > Pictures converts all of a document's pictures either way, File > Save a Copy with Pictures Embedded makes a single file to send, and Save As into another folder offers to bring the linked pictures along. You can paste a picture or drop a picture file on the text.
- **Fold headings.** Click the caret beside any heading from level 1 to 6. The outline follows along. Folded passages still count, save and print.
- **Side panels.** Open either edge or both. Choose Outline (Ctrl+Shift+O), Control Panel, Markdown Source or Styles. Drag the inside border to resize. The Control Panel groups the toolbar commands and lets you move or collapse each section.
- **Toolbar position.** Choose Left, Centered, Right or Off in Settings > Layout. The button beside the zoom percentage hides or restores the toolbar.
- **Four sample themes.** Choose Edit > Settings > Appearance > Load Theme and open default, desert, neon or ocean from the Themes folder.
- **Footnotes.** Insert > Footnote (`Ctrl+Alt+F`) numbers the note, adds its line at the end of the document and takes you there; the same keys bring you back. Footnotes, citations (`[@key]`) and comments (`<!-- … -->`) are saved exactly as written.
- **Plain text.** Open a `.txt` file or choose File > New Plain Text in a Markdown window. Ctrl+N opens another document of the current type. Plain-text mode treats Markdown punctuation literally and turns off automatic smart typography. File > Convert to Markdown… continues a text file in the formatted editor; the original `.txt` stays on disk.
- **Other programs' files.** Markdown and text files in UTF-8, UTF-16 (either byte order) and Windows-1252 open with their characters intact and are saved in their own encoding with their own line endings. New files use UTF-8. A file that is not text is refused, never overwritten.
- **Spelling** in US English, for the whole document, including text you open or paste. Right-click a marked word for suggestions, **Ignore All** (this document, until it is closed), or **Add to Dictionary**. **Settings > Writing** clears the words you added.
- **Word count** at the bottom right, live. With text selected it reads "56 of 1,234 words".
- **Smart typography in Markdown**: curly quotes and apostrophes (the ’90s, rock ’n’ roll), em dashes from two hyphens, en dashes between numbers, ellipses from three periods, as you type. Backspace takes a change back; **Edit > Apply Smart Typography** converts an existing document.
- **Find and Replace** in a bar above the text, with Match case and Whole word. A straight quote in the Find box also finds the curly ones.
- **Printing** in black on white at the type size set in Settings, with page numbers.
- **Settings** in five groups: Appearance (Light or Dark, colors, saved themes), Typography (separate for Markdown and plain text, with installed fonts and bundled IBM Plex Mono), Layout (page width, zoom, icon size, page numbers), Writing (Smart Typography, pictures, spelling) and Startup.
- **Help in the program**: a User Guide (`F1`), the keyboard shortcuts, the list of changes and the license notices.
- **One window per document**, with drafts recovered after an unexpected shutdown, the previous session restored at startup (or a new one, if you prefer), and a warning before overwriting a file another program changed. Saving is manual (`Ctrl+S`). Drop a file on a window to open it.

## What it does not do

No notes library, folders or tags; no cloud or sync; no AI; no export to Word or PDF. Spelling is US English only. Windows only.

## Where it comes from

PicoMarQ is built on [Scratch](https://github.com/erictli/scratch), a Markdown note-taking app by Eric Li and contributors, at upstream commit `9126a5adf78abbabd111302ca0b659ca9278d43a`. It keeps Scratch's editor (React, TipTap) and reshapes it for writers rather than note-takers, with an Electron desktop shell in place of Tauri. If you want a notes library, links between notes, AI editing, Git sync, or a Mac or Linux version, use Scratch itself. Scratch's own README is kept as [UPSTREAM-README.md](UPSTREAM-README.md).

MIT License, as Scratch: see [LICENSE](LICENSE). Notices for the libraries included are in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

## Building from source

Node 22 or newer and npm:

```sh
npm ci
node node_modules/electron/install.js
npm run build
npm start
```

On Windows, `build-windows.cmd` installs dependencies, runs the unit tests and builds the portable Windows ZIP. It requires internet access, Node.js 22+, Windows `tar.exe` and the .NET Framework C# compiler included with standard Windows 10/11 installations. The Windows packaging script compiles the internal per-user registration component from `windows-integration/`. Linux cross-builds can use Mono `mcs`. Set `PICOMARQ_CSC` to specify another compatible compiler. Alternatively, use the `Build Windows candidate` GitHub Actions workflow.

`npm run build` compiles the renderer into `dist/` with TypeScript and Vite. The main process is in `desktop/`. `npm test` runs the unit tests. The checks that drive the real app need a display (Xvfb on Linux) and are listed in [VALIDATION.md](VALIDATION.md).

To reproduce the release build, start from a fresh extraction of the source ZIP. `npm run package:windows` builds the renderer and packages it with the pinned official Windows x64 Electron runtime, the PicoMarQ icon and the application version.

## History

Version 1.8.0 adds folding, two resizable side panels, a live source preview, style previews, configurable toolbar placement and four themes. The new editing controls appear only in Markdown windows.

Version 1.7.1 moves the editing library to a version that corrects a flaw in the way pasted passages are read (prosemirror-view 1.42.4, with prosemirror-model 1.25.11). What a paste gives is unchanged; nothing else in the program changes.

Version 1.7.0 adds the Format and Insert menus, Help with a User Guide, linked pictures, file drop, the heading outline, footnotes, Match case and Whole word in Find, page numbers and the en dash; keeps the toolbar in Markdown Source; regroups Settings; and fixes, among other things, the damage a save did to footnotes, citations and comments, the Tab key leaving the text, Ctrl+Z reaching the document from Settings, Replace without undo in Markdown Source, and formatting lost on paste. The full list is in [CHANGES.md](CHANGES.md).

Version 1.6.1 opens Windows-1252 and UTF-16 text files and preserves their encoding on ordinary saves. When a Windows-1252 edit needs Unicode, Save offers to convert the file to UTF-8. Cancel keeps the edits in the editor, and Save As can write a separate copy.

Version 1.6.0 integrates Windows file associations, window icons by document type, the new default toolbar and a plain-text View menu. Version 1.5.1 added File > Convert to Markdown… in plain-text windows and introduced IBM Plex Mono in Markdown Source.

Version 1.5.0 adds separate typography preferences and previews, bundles IBM Plex Mono, halves the top editing inset, makes plain-text Find and Replace match punctuation literally, and makes Ctrl+N follow the current window. Version 1.4.0 added toolbar customization, optional commands and literal UTF-8 plain-text editing. Version 1.3.4 moves to a newer release of the engine (Electron 44.11.5, with the security fixes since 44.6.0); the program itself is unchanged. Version 1.3.3 stops Undo from emptying a document, keeps the red spelling lines in long paragraphs, makes Find treat what is typed and what Smart Typography makes of it as the same, lets Replace All replace more than 500 matches, and no longer loads pictures from other computers' shared folders. Version 1.3.2 made Find and Replace get along with the spelling checker: Find's highlights no longer take the red lines away from the paragraphs they are in, and text put in by Replace is checked. Version 1.3.1 added Ignore All, Clear Custom Dictionary and Help > About.

What each version changed, and why things are built the way they are: [docs/HISTORY-AND-DESIGN.md](docs/HISTORY-AND-DESIGN.md) and the patches in [history/](history/). The validation of the current version is in [VALIDATION.md](VALIDATION.md).
