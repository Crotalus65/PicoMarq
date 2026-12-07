# PicoMarQ 1.7.1 release checks

1.7.1 differs from 1.7.0 in two libraries and one small piece of the program:

- `package-lock.json` pins prosemirror-view 1.42.4 (1.7.0: 1.41.6) and prosemirror-model 1.25.11 (1.7.0: 1.25.4). No other library changed.
- `src/lib/paste-html.ts` takes a style sheet out of a pasted passage before the library reads it, so that a paste gives what it gave in 1.7.0.

The reasons are in `docs/HISTORY-AND-DESIGN.md`, under “1.7.1: the library update”.

## What was not checked

As for 1.7.0: the Windows executable has not been started on Windows, every check ran on Linux with the Linux build of the same Electron version (44.11.5), and `PicoMarQ.Registration.exe` is the unchanged helper of the 1.6.1 release (SHA-256 `6504347104ab1ac2614ebe8966598a8cc3a9f3e11e8c6208b5f237fc335de524`). Paste from Word was again checked with HTML written the way Word writes it, this time with Word's style sheet in it.

No attempt was made to attack 1.7.0 or 1.7.1 through the flaw the library update is for. What was checked instead:

- The package holds the corrected library: the build folder has prosemirror-view 1.42.4 and prosemirror-model 1.25.11, installed by `npm ci` against the checksums in `package-lock.json`, and the compiled program contains the library's new check of pasted block attributes.
- `npm audit` no longer lists prosemirror-view.
- Copying and pasting work as they did (below).
- The window refuses script that is written into the page: a handler put on an element and a script element added to the page did not run, and the engine reported both as refused.

## Build

Built the same way as 1.7.0: a fresh folder that held the source and nothing else, `npm ci`, then `npm run package:windows`, with Node 22.23.5, npm 10.9.9 and Electron 44.11.5; Electron's Windows package matched the published checksum (`2938040ee81382bb8a99954425a316fee17f23d55f5be0ef413275f7e793c8af`). The finished ZIP was unpacked again and all 184 of its files were compared with the staged release. The executable is a 64-bit Windows GUI program and reports version 1.7.1.

Compared with the 1.7.0 package by checksum, 175 of the 184 files are the same, and none was added or removed. Nine changed: the executable (its version), the compiled program's script and `index.html` in `resources/app/dist`, `package.json`, `CHANGES.md`, `START-HERE.txt`, `RELEASE-VALIDATION.txt` and the two copies of `THIRD-PARTY-NOTICES.txt` (the two version numbers). The main-process files in `resources/app/desktop` and the style sheet are those of 1.7.0.

This file was completed after the build. The finished source ZIP was then extracted and built once more: the compiled program came out byte for byte the same as the one in the package.

Everything below ran against that build, in the folder it was built in.

## Tests in the source

| Command | Result |
| --- | --- |
| `npm test` | All 138 tests pass. The three new ones are in `paste-html`: a style sheet is taken out of a pasted passage, and a passage without one is not touched. |
| `node tests/<name>-smoke.cjs`, 18 scripts | All pass. None was changed. |
| `npm run test:equivalence` | Passes: 64 documents, 3392 edited states, 93 documents saved and read back. |
| `python tests/theme-browser-smoke.py` and `python tests/colors-browser-smoke.py` | Both pass. |

## Checks in the running program

The eight scripts of 1.7.0 (see below: files, Tab and Undo, typing and paste, Find, pictures, menus, settings, printing) were run again without change: 174 checks, all good. So was the run of the program files taken out of the finished ZIP as a packaged program: 10 checks, all good.

One script is new, for the clipboard (12 checks):

- A passage as Word writes it, with a heading, a link, bold words and a paragraph in the Quote style, pasted once without and once with Word's style sheet. Both times it arrived as `# Method`, `[the paper](…)`, `**details**` and a plain paragraph, the same as in 1.7.0. (With the new library and without the change in `paste-html.ts`, the second paste gave `# **Method**`, `[<u>the paper</u>](…)` and an italic paragraph.)
- Words copied inside PicoMarQ and pasted into an empty paragraph, from a heading, a code block, a numbered list that starts at 3, a ticked task, a quotation, a table cell and a paragraph. Each arrived as the kind of block it came from, with its level, language, starting number or tick. The same script gives the same results on 1.7.0.
- The window's refusal of script written into the page, as described above.

| File | SHA-256 |
| --- | --- |
| PicoMarQ-Windows-x64-1.7.1.zip | `7aaa2a9b16adc6cd21456fedcebde163a970a47d7ac1b23d3e1c90da5ad52589` |
| PicoMarQ.exe | `3a0e15ec5f6716d58f7d23aa2a0a1ee608c887919fbe69f4df710b63c4ff37f8` |

---

# PicoMarQ 1.7.0 release checks

## What was not checked

The Windows executable has not been started on Windows. Every check below ran on Linux, with the Linux build of the same Electron version (44.11.5) in a virtual display. The native file choosers and message boxes were answered by script.

Three things were checked through a stand-in for the real thing:

- **Paste from Word** was checked with HTML written the way Word writes it, not with Word.
- **Printing** was checked by printing to PDF and reading the PDF, not on paper.
- **Files dropped on the window** were checked by giving the engine the events a real drop produces, with real files.

The file association helper, `PicoMarQ.Registration.exe`, was not compiled for this release: the build machine had no C# compiler. Its source in `windows-integration/` has not changed since 1.6.1, so the package carries the helper of the 1.6.1 release, byte for byte (SHA-256 `6504347104ab1ac2614ebe8966598a8cc3a9f3e11e8c6208b5f237fc335de524`). Its own suite of 100 checks was not run again. `build-windows.cmd` and the GitHub workflow compile it as before.

## Build

The Windows x64 archive was built in a fresh folder that held the source and nothing else, as the README describes: `npm ci`, then `npm run package:windows`, with Node 22.23.5, npm 10.9.9 and Electron 44.11.5. The packaging script compared Electron's official Windows package with the checksum in the pinned `electron` npm package (`2938040ee81382bb8a99954425a316fee17f23d55f5be0ef413275f7e793c8af`) and put the PicoMarQ name, version and icons on the executable. Afterwards the finished ZIP was unpacked again and all 184 of its files were compared with the staged release. The executable is a 64-bit Windows GUI program and reports version 1.7.0; it holds the application icon and the two document icons, nine sizes each.

Compared with the 1.6.1 package by checksum, 167 of the 184 files are the same, among them the whole Electron runtime and the helper. Three are new: `CHANGES.md`, `USER-GUIDE.md` and `resources/app/desktop/pictures.cjs`. Fourteen changed: the executable (its version), the four files of the compiled program in `resources/app/dist`, four files of the main process (`main.cjs`, `preload.cjs`, `store.cjs`, `toolbar-layouts.json`), `package.json`, `START-HERE.txt`, `KEYBOARD-SHORTCUTS.md`, `RELEASE-VALIDATION.txt` and `Toolbars/Full.toolbar.json`.

This file was completed after that, with the results and the checksums. To make sure the source ZIP as delivered gives the same program, the finished source ZIP was extracted and built once more: the compiled program came out byte for byte the same as the one in the package.

Everything in the next two sections ran against that build, in the folder it was built in.

## Tests in the source

| Command | Result |
| --- | --- |
| `npm test` | All 135 tests pass (1.6.1 had 106). New files: `links`, `pictures`, `markdown-parse`. More cases in: `smart-typography`, `find-text`, `word-count`, `markdown-escape`, `plain-text-encoding`. |
| `node tests/<name>-smoke.cjs`, 18 scripts | All pass: `desktop`, `close-command`, `close-restore`, `startup`, `convert-markdown`, `plain-text-encoding`, `settings`, `typography`, `text-typography`, `toolbar-text-desktop`, `undo`, `pictures`, `word-count`, `find`, `ignore`, `dictionary`, `paragraph`, `spelling`. |
| `npm run test:equivalence` | Passes: 64 documents, 3392 edited states, 93 documents saved and read back. |
| `python tests/theme-browser-smoke.py` and `python tests/colors-browser-smoke.py` | Both pass, run with Chrome (`CHROMIUM_EXECUTABLE`). |

Some of these tests describe the program as it was, and were changed where 1.7.0 changes the program on purpose:

| Test | What changed in it |
| --- | --- |
| `desktop-smoke` | The menu row is File, Edit, View, Insert, Format, Help. View has Outline. Help has five items. Tooltips name their keys. The toolbar is expected to stay in Markdown Source. |
| `dictionary-smoke`, `typography-smoke`, `text-typography-smoke` | Settings has five groups. Smart Typography and Clear Custom Dictionary are under Writing. |
| `theme-browser-smoke`, `colors-browser-smoke` | Saved Themes is inside Appearance. Settings is opened with Ctrl+comma, because the percentage in the status bar now opens the zoom list. |
| `toolbar-text-desktop-smoke` | Command names (“Inline Code”); Customize Toolbar has Cancel and no Close. |
| `find-smoke`, `ignore-smoke`, `paragraph-smoke`, `word-count-smoke`, `text-typography-smoke` | The Find box reads “Find…”. |
| `markdown-equivalence` | New documents: footnotes, citations, comments, `<sup>`, `<sub>`, `<mark>`; and files opened and saved again (wrapped paragraphs, hard line breaks, files ending in a list or a picture, front matter). |

One change is to how a test looks at the screen, not to what it expects. The spelling tests read the red lines from a picture of the window. The Find bar is now a strip above the text, so opening it moves the text down, and a picture taken at that moment could show the frame from before the move, with the lines in the old places. `spelling-harness.cjs` now waits two frames and takes the picture again if the words have moved. Measured against 1.6.1 and 1.7.0, the lines themselves never went away.

`text-typography-smoke` removes its folder with a few retries: on Linux the removal sometimes failed while the program was still closing, in 1.6.1 as well.

## Checks in the running program

These scripts drive the real program through its windows, menus and keys. They were written for this release and are not part of the source.

| Area | Checks | What was done |
| --- | --- | --- |
| Files | 20 | A Windows-1252 file with Windows line endings and a UTF-16 file, each opened, edited and saved in its own encoding. A file that is not text refused and left untouched. A file given at launch whose name ends in `.text`. Footnotes, citations, a comment and tags saved as written after an edit. A wrapped paragraph saved as one line. A file ending in a list. A recent file that has moved. |
| Tab and Undo | 41 | Tab in a paragraph, a list, a code block, Markdown Source and a text file. Ctrl+Z in a box in Settings, in Settings outside a box, in the Find box and in the link box, each leaving the document as it was. Ctrl+Z and Ctrl+Y in the text. Replace and Replace All in Markdown Source and in a text file, each taken back in one step, with the typing before them still there to undo. |
| Typing, links, paste | 17 | Quotes, apostrophes and dashes typed in the formatted view and in Markdown Source, and Backspace after a correction. A web address and a file name typed in the text. Typing after a link. An e-mail address, a file name and a web address in the link box. Ctrl+click on a link to another document, to a picture and to a missing file. Paste from a web page with a numbered list, of a passage and of bullets as Word writes them, of Markdown copied as plain text, and of plain text. |
| Find | 8 | The strip between the toolbar and the text, and a match at the top right of the text left in view. A search for a space. Match case and Whole word, alone and together, in both views. Replace All with Whole word. The bar at the smallest window width. |
| Pictures | 25 | Link, Embed and Cancel, and “Do this every time”. A name with spaces and brackets. The same picture twice. A picture already in the document's folder. A pasted picture. Embed Linked Pictures and Move Embedded Pictures to Files, with Undo. Save a Copy with Pictures Embedded. Save As into another folder. A picture and a document dropped on the window. An untitled document. |
| Menus, toolbar, Help, outline, footnotes | 34 | The menu row in a Markdown window and in a text window. Check marks and gray items in Format, in both views. Commands run from Insert and Format. Insert Footnote, the way back from the note, and the numbering. The outline in both views. The toolbar in Markdown Source, Bold there, and a toolbar on several rows. The keys in the tooltips. The four Help pages from the menu and from F1, and in a text window the note and the gray parts. |
| Settings, zoom and smaller things | 19 | The five groups and what is in each. The switches for Smart Typography (also from the Edit menu), pictures and page numbers. Typography's Reset. Zoom steps, the list of sizes at the bottom right, and choosing one. Customize Toolbar with Cancel, and the new commands in it. The link box's wording. Ctrl+W on the last text window. Heading 5 and 6. A hyphenated word in the word count. |
| Printing | 10 | An eight-page PDF: a paragraph longer than a page, ordinary paragraphs split at the foot of a page, the page numbers on and off, the comment left out, the same pages and type size at another zoom, white paper in Dark mode. A text file of five pages. |

## The program files of the package

The `resources/app` folder was taken out of the finished ZIP and put into the Linux build of Electron 44.11.5 with the executable renamed, so that the program ran as a packaged program and not from the source folder. Ten checks:

- Started with a file named `notes.text`: the file opens.
- Started a second time while the first was running, from another folder, with `chapter two.md` and `list.txt`, then with `draft.text`, then with no file. This is what Windows does when a file is double-clicked. Each time the second program handed its files to the first and ended; the Markdown file opened in a Markdown window and the text file in a text window.
- Help > License Notices showed the notices, read from the program folder. Help > User Guide opened.
- Insert > Picture asked, and linked the picture.

| File | SHA-256 |
| --- | --- |
| PicoMarQ-Windows-x64-1.7.0.zip | `69695ee143a7616dacd0826ce4d09238264d3e312cfa256ecb1aafe49d763b41` |
| PicoMarQ.exe | `c767c012913bd22174b81284d37963c1a8ad5229c46f6ba071a60cfb48fded64` |

---

# PicoMarQ 1.6.1 release checks

The Windows x64 archive was built from a clean renderer output directory with Node 24.22.3, the locked npm dependencies and Electron 44.11.5. The packaging script verified the official Electron archive's checksum, branded the executable and compiled the file association helper. All 181 files in the finished ZIP were compared with the staged release. The executable is a 64-bit Windows GUI application and reports version 1.6.1.

## Plain-text files

All 106 tests run by `npm test` passed after `npm run build`, including 16 new tests in `tests/plain-text-encoding.test.cjs`. They exercise open, ordinary save, saving a new copy, byte-order marks, byte order, mixed line endings on an unchanged save, and a file edited externally during a save. They also check that invalid Unicode in a marked file, unrecognized binary data, and canceled encoding conversions leave the original bytes intact. A separate check exercised opening, editing and saving each of the 123 defined high bytes in Windows-1252.

Three desktop checks ran with Linux Electron. The encoding and conversion checks also exercised the application files packaged for Windows. Native file pickers and confirmation dialogs received scripted responses.

| Command | Checks |
| --- | --- |
| `node tests/plain-text-encoding-smoke.cjs` | Open Windows-1252 at launch, edit and save, cancel a UTF-8 conversion on Save and on Close, accept the conversion, then use File > Open, Save and Revert with UTF-16BE. |
| `node tests/toolbar-text-desktop-smoke.cjs` | Open and reopen literal UTF-8 text, preserve its signature and CRLF line endings, and exercise the default toolbar. |
| `node tests/convert-markdown-smoke.cjs` | Convert saved and untitled text to Markdown, handle canceled and rejected paths, retain current edits, restore recovered drafts, and use Save As. |

The registration suite also passed its 100 isolated checks under Mono. The Windows executable has not been launched on a native Windows desktop for this release.

| File | SHA-256 |
| --- | --- |
| PicoMarQ-Windows-x64-1.6.1.zip | `9df52ff837a9f5809a55481f7ad4d8fd75aa48d1fa10aada37ec9d8ab427db63` |
| PicoMarQ.exe | `e77a75a9699b65335c91abd50d99d6b9d71c20bd220d323100b25dcbb80605cd` |

---

# PicoMarQ 1.6.0 release checks

## Editor and toolbar

TypeScript and Vite built the renderer with Node 24.22.3. All 90 JavaScript and TypeScript unit tests passed. Toolbar tests cover the new default, migration of a saved 1.5.1 default, preservation of the user's other layouts, and saving the Prose preset after migration.

Four desktop tests ran with Electron 44.11.5 in a virtual Linux display. To repeat them, build the source, run `npm test`, then run each script with Node in a graphical session.

| Script under tests/ | Coverage |
| --- | --- |
| desktop-smoke.cjs | Open, save, revert, native menus, shortcuts, undo and recovery across windows. |
| toolbar-text-desktop-smoke.cjs | Default toolbar, customization and reset, opening a TXT file, literal characters, UTF-8 BOM and CRLF. |
| convert-markdown-smoke.cjs | Markdown and plain-text View menus across simultaneous windows, saved and untitled conversions, canceled or rejected destinations, Save As, source font and recovered drafts. This test also passed against the application resources staged for Windows. |
| settings-smoke.cjs | Typography controls, editor width and restoring a theme. |

A separate window-system check read the displayed native window icon pixels from the packaged application resources in Linux Electron. It confirmed red in both Markdown views, blue for saved and untitled text, independent colors in simultaneous windows, and color changes after Save As and Convert to Markdown. The Windows Settings button in the packaged renderer was also exercised with stand-ins for the Windows services. It requested the PicoMarq Default apps page, fell back to the general Default apps page when the first request failed, and displayed a registration error with the button available for retry.

## Windows file associations

The C# registration tests passed all 100 checks against isolated temporary registry keys using Mono. They covered both extensions, the exact chooser label, per-type icons and open commands, repeated launches, a moved portable folder, competing entries, and preservation of existing default selections and hashes.

A second integration check used the registration implementation from the released File Types 1.1 executable. After 1.6 took over both existing ProgIDs, the selected file types still pointed to those ProgIDs, the icon paths pointed into PicoMarQ.exe, and running the old helper's registration or removal routines left the 1.6 registration intact.

To run the isolated registration suite on Windows, open Command Prompt in the source folder and run the following commands.

```bat
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /out:"%TEMP%\PicoMarQ-RegistrationTests.exe" windows-integration\FileTypes.cs windows-integration\tests\RegistrationTests.cs
"%TEMP%\PicoMarQ-RegistrationTests.exe"
```

## Release artifacts

The Windows x64 build used the official Electron 44.11.5 archive after verifying its SHA-256 against the pinned Electron package. The packaging script checked the executable's code and data sections, entry point, version fields, icon resources and relocation positions.

An independent read of the finished Windows ZIP verified its integrity and compared every one of its 180 files with the staged release. The embedded toolbar matched all 19 entries of the supplied JSON in order. All nine frames in each native executable icon group were byte-identical to the source artwork. Group 1 holds the original application icon, group 43001 the red MD document and group 43002 the blue TXT document. Both document icons also matched the released 1.1 helper assets byte for byte. The executable reports ProductName PicoMarQ, FileDescription PicoMarq and version 1.6.0.

| Windows download or file | SHA-256 |
| --- | --- |
| PicoMarQ-Windows-x64-1.6.0.zip | `9ab453c3d5468b3b35a248bd2ee062c10d7a8314f82108d2e8b5e98e66ebf612` |
| PicoMarQ.exe | `04469a662b65d677fc39f4d6c918d3c74044f8b9da016f6378c8f89ef31f794f` |

The Windows executable was cross-built. Launching it on a native Windows 11 desktop and viewing the associations in Explorer and Default apps remain manual checks.
