import { Extension } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { isHistoryTransaction } from '@tiptap/pm/history';
import { Plugin, PluginKey, Selection, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';

// Positions are document offsets, the same ones the outline uses. The end is
// exclusive. Only headings at the document level start a section.
interface Section { at: number; level: number; from: number; end: number }
interface Folds {
  sections: Map<number, Section>;
  closed: Set<number>;
  decorations: DecorationSet;
}
export const foldKey = new PluginKey<Folds>('headingFolds');

export function sectionsOf(doc: Node): Map<number, Section> {
  const stack: Section[] = [], sections = new Map<number, Section>();
  doc.forEach((node, at) => {
    if (node.type.name !== 'heading') return;
    const level = Number(node.attrs.level);
    while (stack.length && stack[stack.length - 1].level >= level) stack.pop()!.end = at;
    const item = { at, level, from: at + node.nodeSize, end: doc.content.size };
    stack.push(item);
    sections.set(at, item);
  });
  for (const [at, section] of sections) if (section.from === section.end) sections.delete(at);
  return sections;
}

function button(view: EditorView, position: () => number | undefined, closed: boolean) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'heading-caret';
  element.contentEditable = 'false';
  element.tabIndex = -1;
  element.setAttribute('aria-expanded', String(!closed));
  element.title = closed ? 'Expand section' : 'Collapse section';
  element.setAttribute('aria-label', element.title);
  element.addEventListener('mousedown', e => e.preventDefault());
  element.addEventListener('click', () => {
    const pos = position();
    if (pos !== undefined) toggleFold(view, pos - 1);
  });
  return element;
}

function draw(doc: Node, sections: Map<number, Section>, closed: Set<number>): Folds {
  const decorations: Decoration[] = [];
  for (const { at } of sections.values()) {
    const collapsed = closed.has(at);
    decorations.push(Decoration.widget(at + 1, (view, pos) => button(view, pos, collapsed), {
      side: -1, key: 'fold-' + collapsed, ignoreSelection: true, stopEvent: () => true,
    }));
  }
  if (closed.size) {
    let until = 0;
    doc.forEach((node, at) => {
      if (at < until) decorations.push(Decoration.node(at, at + node.nodeSize, { class: 'fold-hidden' }));
      else if (closed.has(at)) until = sections.get(at)!.end;
    });
  }
  return { sections, closed, decorations: DecorationSet.create(doc, decorations) };
}

function viewChange(tr: Transaction, closed: Set<number>) {
  return tr.setMeta(foldKey, closed).setMeta('addToHistory', false);
}

export function toggleFold(view: EditorView, at: number) {
  const state = view.state, folds = foldKey.getState(state);
  const section = folds?.sections.get(at);
  if (!folds || !section) return;
  const closed = new Set(folds.closed);
  const tr = state.tr;
  if (!closed.delete(at)) {
    closed.add(at);
    const { from, to } = state.selection;
    if (to >= section.from && from < section.end) tr.setSelection(TextSelection.create(state.doc, section.from - 1));
  }
  view.dispatch(viewChange(tr, closed));
}

function containing(state: EditorState, from: number, to = from) {
  const folds = foldKey.getState(state);
  if (!folds?.closed.size) return [];
  return [...folds.closed].filter(at => {
    const range = folds.sections.get(at)!;
    return from < range.end && (to > range.from || (from === to && from === range.from));
  });
}

// A jump to a child heading opens its ancestors but leaves its own fold intact.
export function reveal(view: EditorView, from: number, to = from) {
  const hits = containing(view.state, from, to);
  if (!hits.length) return false;
  const closed = new Set(foldKey.getState(view.state)!.closed);
  hits.forEach(at => closed.delete(at));
  view.dispatch(viewChange(view.state.tr, closed));
  return true;
}

// Avoid a join across a hidden boundary or a destructive replacement of a
// selection spanning a fold. Show what would change and let the writer retry.
function protect(view: EditorView, direction = 0) {
  const { from, to, empty } = view.state.selection;
  if (!empty) return reveal(view, from, to);
  if (direction === 1) return reveal(view, from + 1);
  if (direction === -1) return reveal(view, from - 2);
  return false;
}
export const HeadingFolds = Extension.create({
  name: 'headingFolds',
  priority: 1100,
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [new Plugin<Folds>({
      key: foldKey,
      state: {
        init: (_, state) => draw(state.doc, sectionsOf(state.doc), new Set()),
        apply(tr, previous) {
          const requested: Set<number> | undefined = tr.getMeta(foldKey);
          if (!tr.docChanged && !requested) return previous;
          // Looking at source and returning without changing it preserves folds.
          if (tr.getMeta('preventUpdate') !== undefined && tr.before.eq(tr.doc)) return previous;
          if (!tr.docChanged && requested) return draw(tr.doc, previous.sections, requested);
          const sections = sectionsOf(tr.doc), closed = new Set<number>();
          for (const at of previous.closed) {
            const mapped = tr.mapping.mapResult(at, 1);
            if (!mapped.deleted && sections.has(mapped.pos)) closed.add(mapped.pos);
          }
          return draw(tr.doc, sections, closed);
        },
      },
      props: {
        decorations: state => foldKey.getState(state)?.decorations,
        handleDOMEvents: {
          beforeinput(view, event) {
            const type = (event as InputEvent).inputType;
            if (/^history/.test(type)) return false;
            const intercepted = protect(view, /Backward$/.test(type) ? -1 : /Forward$/.test(type) ? 1 : 0);
            if (intercepted) event.preventDefault();
            return intercepted;
          },
          cut(view, e) {
            if (!protect(view)) return false;
            e.preventDefault();
            return true;
          },
        },
        handleKeyDown(view, e) {
          if (e.key === 'Backspace' || e.key === 'Delete') return protect(view, e.key === 'Backspace' ? -1 : 1);
          if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || e.key === 'Enter')) return protect(view);
          return false;
        },
      },
      filterTransaction(tr, state) {
        if (!tr.docChanged || !foldKey.getState(state)?.closed.size || isHistoryTransaction(tr)
          || tr.getMeta('preventUpdate') !== undefined || tr.getMeta('replaceAll')) return true;
        const { from, to } = state.selection;
        let hits = containing(state, from, to);
        // A keyboard command can join blocks even with an empty selection.
        tr.mapping.maps[0]?.forEach((start, end) => {
          if (end > start && !hits.length) hits = containing(state, start, end);
        });
        if (!hits.length) return true;
        queueMicrotask(() => {
          if (editor.isDestroyed || editor.state.doc !== state.doc) return;
          const closed = new Set(foldKey.getState(editor.state)?.closed);
          hits.forEach(at => closed.delete(at));
          editor.view.dispatch(viewChange(editor.state.tr, closed));
        });
        return false;
      },
      appendTransaction(transactions, before, state) {
        if (!transactions.some(tr => tr.selectionSet || tr.docChanged)) return;
        const { head, empty } = state.selection;
        const hits = containing(state, head);
        if (!hits.length) return;
        const folds = foldKey.getState(state)!;
        const outer = folds.sections.get(Math.min(...hits))!;
        // Cursor keys can resolve into a hidden block. Skip it in either direction.
        if (empty && before.selection.empty && before.doc === state.doc) {
          const forwards = before.selection.head < outer.from;
          const next = forwards && outer.end < state.doc.content.size
            ? Selection.near(state.doc.resolve(outer.end), 1)
            : TextSelection.create(state.doc, outer.from - 1);
          return state.tr.setSelection(next).setMeta('addToHistory', false);
        }
        const closed = new Set(folds.closed);
        hits.forEach(at => closed.delete(at));
        return viewChange(state.tr, closed);
      },
    })];
  },
});
