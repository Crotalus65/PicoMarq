import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import type { OutlineEntry } from '../../lib/outline';
import { foldKey, toggleFold } from './HeadingFolds';

export function Outline({ editor, source, entries, current, onGo }: {
  editor: Editor;
  source: boolean;
  entries: OutlineEntry[];
  current: number;
  onGo: (index: number) => void;
}) {
  const [, refresh] = useState(0);
  useEffect(() => {
    let sections = foldKey.getState(editor.state)?.sections.size;
    // A paragraph added to an empty section changes the caret even if every
    // heading stays in place. Fold-only changes do not fire a document update.
    const changed = ({ transaction }: { transaction: import('@tiptap/pm/state').Transaction }) => {
      const count = foldKey.getState(editor.state)?.sections.size;
      if (transaction.getMeta(foldKey) || count !== sections) refresh(n => n + 1);
      sections = count;
    };
    editor.on('transaction', changed);
    return () => { editor.off('transaction', changed); };
  }, [editor]);
  const folds = !source ? foldKey.getState(editor.state) : undefined;
  const top = entries.reduce((least, entry) => Math.min(least, entry.level), 6);
  let hiddenUntil = 0;
  return <div data-outline className="panel-scroll" role="list" aria-label="Outline">
    {!entries.length && <p className="px-3 py-2 text-text-muted leading-relaxed">
      No headings yet. Choose Format &gt; Heading to add one.
    </p>}
    {entries.map((entry, index) => {
      if (entry.at < hiddenUntil) return null;
      const section = folds?.sections.get(entry.at);
      const closed = folds?.closed.has(entry.at);
      if (section && closed) hiddenUntil = section.end;
      const label = entry.text || '(empty heading)';
      return <div role="listitem" key={index} className="outline-row" data-level={entry.level}
        aria-current={index === current ? 'location' : undefined}
        style={{ paddingLeft: 3 + (entry.level - top) * 12, fontWeight: entry.level === top ? 500 : undefined }}>
        {section ? <button type="button" className="outline-caret" aria-expanded={!closed}
          title={closed ? 'Expand section' : 'Collapse section'} aria-label={(closed ? 'Expand ' : 'Collapse ') + label}
          onMouseDown={e => e.preventDefault()} onClick={() => toggleFold(editor.view, entry.at)}/> : <span/>}
        <button type="button" title={label} className="truncate" onMouseDown={e => e.preventDefault()}
          onClick={() => onGo(index)}>{label}</button>
      </div>;
    })}
  </div>;
}
