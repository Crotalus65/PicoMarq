import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restorePanels, restoreSections, fitPanels, openTab, groups } from '../src/lib/panels.ts';
import { sectionsOf } from '../src/components/editor/HeadingFolds.ts';
import { Schema } from '@tiptap/pm/model';

test('upgrading an existing outline, swapping tabs and restoring both widths', () => {
  const initial = restorePanels(undefined, true);
  assert.equal(initial.left.open, true);
  const both = openTab(initial, 'right', 'control');
  const swapped = openTab(both, 'right', 'outline');
  assert.equal(swapped.left.tab, 'control');
  assert.equal(swapped.right.tab, 'outline');
  assert.deepEqual(fitPanels(swapped, 600), { left: 0, right: 256 });
  assert.deepEqual(fitPanels(swapped, 1200), { left: 268, right: 268 });
  for (let width = 400; width < 1500; width++) {
    const fit = fitPanels(swapped, width);
    assert.ok(fit.left + fit.right + 24 <= width - Math.min(320, width - 224));
  }
});

test('invalid panel state and duplicate groups recover gracefully', () => {
  const saved = restorePanels();
  saved.left.tab = saved.right.tab;
  saved.right.width = -15;
  saved.left.width = Infinity;
  const restored = restorePanels(saved);
  assert.notEqual(restored.left.tab, restored.right.tab);
  assert.equal(restored.right.width, 200);
  assert.equal(restored.left.width, 268);
  const result = restoreSections({ order: ['text', 'text', 'file'], closed: ['tables', 'tables'] });
  assert.deepEqual(result.order, ['text', 'file', 'special', 'tables', 'editing']);
  assert.deepEqual(result.closed, ['tables']);
  assert.deepEqual(restoreSections().order, groups);
});

test('heading ranges include children, stop at peers and omit empty sections', () => {
  const schema = new Schema({nodes: {
    doc: { content: 'block+' }, heading: { group: 'block', content: 'text*', attrs: { level: {} } },
    paragraph: { group: 'block', content: 'text*' }, text: {}
  }});
  const doc = schema.node('doc', null, [1, 2, 6, 0, 2, 2, 0, 1].map(level =>
    level ? schema.node('heading', {level}) : schema.node('paragraph')));
  assert.deepEqual([...sectionsOf(doc).values()].map(s => [s.at, s.from, s.end]),
    [[0,2,14], [2,4,8], [4,6,8], [10,12,14]]);
});
