# PicoMarQ 1.8.0 release checks

## Build and scope

The portable Windows x64 package was cross-built on Linux from the 1.8.0 source, based on commit 2356f79cba87f00376db11447769a97ce1bf26f4. Dependencies were installed from the lockfile. The renderer was compiled with TypeScript and Vite. Mono 6.12 compiled the Windows registration utility from the existing C# sources. Its SHA-256 matches the registration utility in 1.7.1.

The desktop checks used Electron 44.11.5 on Linux with a virtual display. Four checks ran directly against the resources/app folder extracted from the finished Windows ZIP. They covered the new panels, text typography, plain-text encoding and conversion to Markdown. These checks do not certify native Windows startup, Windows Explorer file associations, printer drivers or a particular set of installed Windows fonts.

## Results

| Check | Result |
| --- | --- |
| npm run build | Passed |
| npm test | 142 tests passed, including section boundaries, panel sizing and swaps, preference recovery and all four bundled themes |
| node tests/panels-smoke.cjs | Passed in the source build and against the extracted application |
| 18 existing Electron desktop scripts | All passed. One concurrent run of find-smoke.cjs failed its timed replacement check. The complete script passed on an isolated rerun without changing the code or test. |
| npm run test:equivalence | Passed for 64 documents, 3,392 edited states and 93 round trips |
| Python browser checks for themes and colors | Both passed in Chromium |
| Windows package inspection | All 188 files matched the staging directory. The four themes matched the supplied JSON files byte for byte. The Windows file version is 1.8.0. |

### New behavior exercised in Electron

- Fold a child and its parent, expand only the parent, and locate hidden text with Find. Check the heading list, active heading, word count, saved indicator and undo state.
- Check that Backspace at the start of a heading after a folded section reveals the text without deleting it. Verify that print media includes the hidden content and omits the panels. Save while folded and inspect the Markdown on disk.
- Open both panels, swap the Outline and Control Panel, invoke Ctrl+Shift+O, drag a border, shrink and enlarge the window, and verify the restored width after restarting.
- Collapse and move command groups. Insert a table from the grid, add a row and delete the table. Verify that the nine table manipulation commands turn off outside a table.
- Apply heading and paragraph styles. Select and copy from the read-only source, edit in both main views, scroll both ways and verify the saved text.
- Change toolbar alignment, hide and restore it, and restart. Load each supplied theme through the Settings controls and check the text and icon colors.
- Open plain text with Markdown preferences already saved and check literal text, the absence of Markdown panels and the existing typography, encoding, save and conversion behavior.

## Package integrity

The packager checked the official Electron Windows x64 archive against the digest in the pinned Electron package. The packaged runtime files were compared with the upstream archive, excluding the renamed and rebranded executable and the removed Electron sample app. The icon step also checked that the executable's code and data sections were unchanged.

| File from the Linux cross-build | SHA-256 |
| --- | --- |
| electron-v44.11.5-win32-x64.zip | 2938040ee81382bb8a99954425a316fee17f23d55f5be0ef413275f7e793c8af |
| PicoMarQ.Registration.exe | 6504347104ab1ac2614ebe8966598a8cc3a9f3e11e8c6208b5f237fc335de524 |
| PicoMarQ.exe | 268912b2ea99989fe780f7da3951699653cfa57f07724585782aec2107fbfd15 |
| PicoMarQ-Windows-x64-1.8.0.zip | 67da38bd1aad36e60613ce553c33a5ba54a511cd1821ba69b518a010ac40e109 |

Separately built ZIPs can differ in timestamps, compression and C# compiler output. Use the checksums provided with the particular download.
