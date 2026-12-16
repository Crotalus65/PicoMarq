const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { _electron } = require('playwright');
const { expect } = require('playwright/test');

const root = process.env.PICOMARQ_TEST_APP || path.resolve(__dirname, '..');
const work = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'pico-panels-'));
const draft = path.join(work, 'draft.md');
const literal = path.join(work, 'literal.txt');
const sample = [
  '# A day in the hills', 'Before sunrise.', '## The trail', 'A brown hare ran across the trail.',
  '### A clearing', 'On the way up we stopped for a moment.', '## At the summit', 'Clouds over the valley.',
  '# The return', 'Downhill all the way.', '###### Coda', 'Goodnight.',
].join('\n\n');
const launch = file => _electron.launch({ executablePath: require('electron'),
  args: [...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : []), root, file],
  env: { ...process.env, SCRATCH_TEST_MODE: '1', SCRATCH_TEST_DATA: path.join(work, 'profile') },
});
async function inWindow(app, page, method, arg) {
  const handle = await app.browserWindow(page);
  try { await handle.evaluate(method, arg); } finally { await handle.dispose(); }
}
const resize = (app, page, w) => inWindow(app, page, (win, width) => { win.unmaximize(); win.setSize(width, 870); }, w);
const send = (app, page, action) => inWindow(app, page, (w, action) => w.webContents.send('scratch:command', { action }), action);
const snap = (page, name) => process.env.PICO_SCREEN ? page.screenshot({path: path.join(process.env.PICO_SCREEN, name + '.png')}) : undefined;

async function check() {
  await fs.writeFile(draft, sample);
  await fs.writeFile(literal, sample);
  const errors = [];
  let app = await launch(draft);
  try {
    const page = await app.firstWindow();
    const shortcut = keyCode => inWindow(app, page, (win, keyCode) => {
      win.focus();
      for (const type of ['keyDown', 'keyUp']) {
        win.webContents.sendInputEvent({ type, keyCode, modifiers: ['control', 'shift'] });
      }
    }, keyCode);
    page.setDefaultTimeout(4500);
    page.on('pageerror', e => errors.push(e.message));
    const rich = page.locator('.tiptap:visible');
    const heading = rich.locator('h1').first();
    const child = rich.locator('h2').first();
    const left = page.locator('[data-side=left]');
    const right = page.locator('[data-side=right]');
    const bar = page.locator('[data-formatting-toolbar]');
    const table = page.locator('[data-group=tables]');
    const panel = page.locator('[data-control-panel]');
    const outline = page.locator('[data-outline]');
    await expect(heading).toContainText('A day');
    await resize(app, page, 1240);
    await left.locator('.panel-caret').click();
    await right.locator('.panel-caret').click();
    await expect(outline.locator('[role=listitem]')).toHaveCount(6);
    await expect(rich.locator('.heading-caret')).toHaveCount(6);
    await expect(panel.locator('[data-group]')).toHaveCount(5);
    await expect(panel.locator('[data-group=text] [data-command]')).toHaveCount(13);
    await expect(table.locator('button[data-command]:disabled')).toHaveCount(9);
    await expect(table.locator('[data-command=table]')).toBeEnabled();
    await expect(panel.locator('[data-command=bold]')).toHaveCSS('color', 'rgb(0, 0, 0)');
    await snap(page, 'both');
    const words = await page.locator('footer').innerText();
    await child.locator('.heading-caret').click();
    await expect(rich.locator('h3')).toBeHidden();
    await expect(outline.getByRole('button', {name:'Expand The trail'})).toBeVisible();
    await heading.locator('.heading-caret').click();
    await expect(child).toBeHidden();
    await expect(rich.locator('h1').last()).toBeVisible();
    await expect(outline.locator('[role=listitem]')).toHaveCount(3);
    assert.equal(await page.locator('footer').innerText(), words);
    await expect(page.getByRole('status', {name:'All changes saved'})).toBeVisible();
    await expect(panel.locator('[data-command=undo]')).toBeDisabled();
    await snap(page, 'folds');
    await page.emulateMedia({media:'print'});
    await expect(rich.locator('h3')).toBeVisible();
    await expect(left).toBeHidden();
    await page.emulateMedia({media:'screen'});
    await outline.getByRole('button', {name:'Expand A day in the hills'}).click();
    await expect(child).toBeVisible();
    await expect(rich.locator('h3')).toBeHidden();
    await send(app, page, 'find');
    await page.getByRole('textbox', {name:'Find',exact:true}).fill('brown hare');
    await expect(rich.locator('h3')).toBeVisible();
    await page.keyboard.press('Escape');
    await outline.getByRole('button',{name:'At the summit',exact:true}).click();
    await expect(outline.locator('[aria-current]')).toContainText('At the summit');
    await child.locator('.heading-caret').click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Backspace');
    await expect(rich.locator('h3')).toBeVisible();
    assert.equal(await fs.readFile(draft,'utf8'), sample);
    await expect(page.getByRole('status', {name:'All changes saved'})).toBeVisible();
    console.log('PASS: nested folds, document and outline, find, heading jumps, print, counts, undo and hidden-text protection');

    await panel.getByRole('button', {name:'Special formatting',exact:true}).click();
    await expect(panel.locator('[data-group=special] [data-command]')).toHaveCount(0);
    await panel.getByRole('button', {name:'Move Tables up'}).click();
    assert.equal(await panel.locator('section').nth(1).getAttribute('data-group'), 'tables');
    await left.locator('[data-tab=control]').click();
    await expect(left.locator('[data-control-panel]')).toBeVisible();
    await expect(right.locator('[data-outline]')).toBeVisible();
    await shortcut('o');
    await expect(outline).toHaveCount(0);
    await shortcut('o');
    await expect(outline).toBeVisible();
    const grip = await left.locator('.panel-grip').boundingBox();
    await page.mouse.move(grip.x + 4, grip.y + 20);
    await page.mouse.down();
    await page.mouse.move(grip.x + 44, grip.y + 20, {steps:5});
    await page.mouse.up();
    await expect(left.locator('aside')).toHaveCSS('width', '308px');
    await resize(app,page,640);
    await expect(page.locator('.panel-body:visible')).toHaveCount(1);
    await resize(app,page,1240);
    await expect(page.locator('.panel-body:visible')).toHaveCount(2);
    await expect(left.locator('aside')).toHaveCSS('width','308px');
    await right.locator('[data-tab=styles]').click();
    await expect(page.locator('[data-style]')).toHaveCount(17);
    await rich.locator('p').first().click();
    await page.locator('[data-style=heading-4]').click();
    await expect(rich.locator('h4')).toHaveText('Before sunrise.');
    await expect(page.locator('[data-style=heading-4]')).toHaveAttribute('aria-pressed','true');
    await snap(page, 'styles');
    await page.locator('[data-style=paragraph]').click();
    await expect(rich.locator('h4')).toHaveCount(0);
    await table.locator('[data-command=table]').click();
    await page.getByRole('button',{name:'Insert 2 × 3 table'}).click();
    await expect(rich.locator('table tr')).toHaveCount(2);
    await rich.locator('td').first().click();
    await expect(table.locator('[data-command=row-after]')).toBeEnabled();
    await table.locator('[data-command=row-after]').click();
    await expect(rich.locator('table tr')).toHaveCount(3);
    await table.locator('[data-command=table-delete]').click();
    await expect(table.locator('button[data-command]:disabled')).toHaveCount(9);
    console.log('PASS: panel swap, group collapse and reorder, resize, compact window, styles and table actions');

    await right.locator('[data-tab=source]').click();
    const preview = page.locator('[data-source-panel] textarea');
    await expect(preview).toHaveJSProperty('readOnly',true);
    await expect(preview).toHaveValue(/The trail/);
    await preview.evaluate(el => { el.focus(); el.setSelectionRange(2, 20); });
    await page.keyboard.press('Control+c');
    await expect.poll(() => app.evaluate(({clipboard}) => clipboard.readText())).toBe('A day in the hills');
    await page.keyboard.type('discard');
    await expect(preview).not.toHaveValue(/discard/);
    await rich.locator('p').last().click();
    await page.keyboard.press('End');
    await page.keyboard.type(' More tomorrow.');
    await expect(preview).toHaveValue(/More tomorrow/);
    await snap(page, 'preview');
    await right.getByRole('button',{name:'Edit source'}).click();
    const source = page.getByRole('textbox',{name:'Markdown source',exact:true});
    await expect(source).toBeEditable();
    await source.press('Control+End');
    await page.keyboard.type(' Another line.');
    await page.keyboard.insertText(('\n\nCloudless sky and clear air.').repeat(60));
    await expect(preview).toHaveValue(/Another line/);
    await right.getByRole('button',{name:'Formatted view'}).click();
    await expect(rich).toContainText('Another line.');
    const scroll = page.locator('[data-editor-scroll]');
    const ratio = el => el.scrollTop / (el.scrollHeight - el.clientHeight);
    await scroll.evaluate(el => el.scrollTop = (el.scrollHeight - el.clientHeight) / 2);
    await expect.poll(() => preview.evaluate(ratio)).toBeCloseTo(.5, 1);
    await preview.evaluate(el => el.scrollTop = 0);
    await expect.poll(() => scroll.evaluate(ratio)).toBeCloseTo(0, 1);
    await heading.locator('.heading-caret').click();
    await send(app,page,'save');
    await expect.poll(() => fs.readFile(draft,'utf8')).toMatch(/brown hare[\s\S]*Another line/);
    await send(app,page,'settings');
    const position = page.locator('#toolbar-position');
    await position.selectOption('center');
    await page.getByRole('button',{name:'Back to document'}).click();
    await expect(bar).toHaveCSS('justify-content','center');
    await send(app,page,'settings');
    await position.selectOption('right');
    await position.selectOption('off');
    await page.getByRole('button',{name:'Back to document'}).click();
    await expect(bar).toBeHidden();
    await page.getByRole('button',{name:'Toggle toolbar'}).click();
    await expect(bar).toHaveCSS('justify-content','flex-end');
    await expect(bar).toBeVisible();
    assert.deepEqual(errors,[]);
    console.log('PASS: live read-only source, editable full source, saved folded content, toolbar alignment and toggle');

    await app.close();
    app = await launch(draft);
    const next = await app.firstWindow();
    await expect(next.locator('[data-side=left] aside')).toHaveCSS('width','308px');
    await expect(next.locator('[data-group=special] [aria-expanded]')).toHaveAttribute('aria-expanded','false');
    await expect(next.locator('[data-control-panel] section').nth(1)).toHaveAttribute('data-group','tables');
    await expect(next.locator('[data-source-panel] textarea')).toHaveValue(/Another line/);
    await expect(next.locator('[data-formatting-toolbar]')).toHaveCSS('justify-content','flex-end');
    await send(app, next, 'settings');
    const themes = process.env.PICOMARQ_TEST_APP ? path.resolve(root, '../../Themes') : path.join(root, 'Themes');
    for (const name of ['default', 'desert', 'neon', 'ocean']) {
      await app.evaluate(({dialog}, file) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
      }, path.join(themes, name + '.json'));
      await next.locator('[data-theme-action=load]').click();
      await expect(next.locator('[data-theme-status]')).toContainText('Loaded theme: ' + name + '.json');
      await expect(next.locator('#toolbar-position')).toHaveValue('right');
    }
    await next.getByRole('button', {name:'Back to document'}).click();
    await expect(next.locator('[data-control-panel] [data-command=bold]')).toHaveCSS('color',
      await next.locator('.tiptap').evaluate(el => getComputedStyle(el).color));
    await snap(next, 'ocean');
    console.log('PASS: all four theme files loaded, command colors follow text, toolbar position retained');
    const opened = app.waitForEvent('window');
    await app.evaluate(({dialog}, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
    }, literal);
    await send(app, next, 'open');
    const txt = await opened;
    await expect(txt.getByRole('textbox',{name:'Plain text',exact:true})).toHaveValue(sample);
    await expect(txt.locator('.panel-dock, .heading-caret, [aria-label="Toggle toolbar"]')).toHaveCount(0);
    await expect(txt.locator('[data-formatting-toolbar]')).toBeHidden();
    await send(app, txt, 'settings');
    await expect(txt.locator('#toolbar-icon-size')).toBeVisible();
    await expect(txt.locator('#toolbar-position')).toHaveCount(0);
    console.log('PASS: restored controls and panel widths, no Markdown panels or toolbar in plain text');
  } finally {
    await app.close();
    await fs.rm(work,{recursive:true,force:true});
  }
}
check().catch(error => {console.error(error);process.exitCode=1;});
