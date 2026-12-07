import { useEffect, useMemo, useRef, useState } from 'react';
import { Marked } from 'marked';
import { errorText, invoke } from '../../lib/desktop';
import { cn } from '../../lib/utils';
import guide from '../../../docs/USER-GUIDE.md?raw';
import shortcuts from '../../../docs/KEYBOARD-SHORTCUTS.md?raw';
import changes from '../../../CHANGES.md?raw';

// Help: the User Guide, the Keyboard Shortcuts, What's New and the License
// Notices, to read inside the program. Nothing here can be changed.
//
// The first three are the Markdown files of the same names (docs/ and
// CHANGES.md), built into the program. In them, a part that applies to
// Markdown documents only stands between the comments "markdown-only" and
// "/markdown-only". In a text window those parts are shown in gray, under a
// line that says why.

export type HelpTab = 'guide' | 'shortcuts' | 'changes' | 'licenses';
const TABS: Array<{ id: HelpTab; label: string }> = [
  { id: 'guide', label: 'User Guide' },
  { id: 'shortcuts', label: 'Keyboard Shortcuts' },
  { id: 'changes', label: 'What’s New' },
  { id: 'licenses', label: 'License Notices' },
];
const SOURCES: Record<Exclude<HelpTab, 'licenses'>, string> = { guide, shortcuts, changes };

// A reader of its own: the editor adds rules of its own to the shared one.
const reader = new Marked({ gfm: true });
/** A help document as HTML, with its Markdown-only parts marked. */
export function renderHelp(markdown: string): string {
  return (reader.parse(markdown, { async: false }) as string)
    .replace(/<!--\s*markdown-only\s*-->/g, '<div class="markdown-only">')
    .replace(/<!--\s*\/markdown-only\s*-->/g, '</div>');
}

interface Licenses { license: string; notices: string }

export function HelpDialog({ tab, plainText, onTab, close }: {
  tab: HelpTab;
  /** The window holds a plain text file: the Markdown-only parts are grayed. */
  plainText: boolean;
  onTab: (tab: HelpTab) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [licenses, setLicenses] = useState<Licenses | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => { dialog.current?.showModal(); }, []);
  // Each page starts at its top, with the keyboard on it: the arrow keys and Page Down scroll.
  useEffect(() => {
    if (page.current) page.current.scrollTop = 0;
    page.current?.focus({ preventScroll: true });
  }, [tab]);
  useEffect(() => {
    if (tab !== 'licenses' || licenses) return;
    let current = true;
    invoke<Licenses>('help_licenses').then(value => { if (current) setLicenses(value); }).catch(error => { if (current) setProblem(errorText(error)); });
    return () => { current = false; };
  }, [tab, licenses]);
  const html = useMemo(() => (tab === 'licenses' ? '' : renderHelp(SOURCES[tab])), [tab]);
  const grayed = plainText && (tab === 'guide' || tab === 'shortcuts');
  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); close(); }} aria-label="Help" className="m-auto rounded-lg bg-bg text-text border border-border p-0 w-[min(900px,94vw)] h-[min(900px,90vh)] max-h-[90vh] shadow-xl backdrop:bg-black/40">
    <div className="h-full flex flex-col text-sm">
      <div className="shrink-0 flex items-end gap-1 px-4 pt-3 border-b border-border" role="tablist" aria-label="Help pages">
        {TABS.map(({ id, label }) => <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          onClick={() => onTab(id)}
          className={cn('px-3 py-1.5 -mb-px rounded-t border border-transparent text-xs cursor-pointer', tab === id ? 'border-border border-b-bg bg-bg font-semibold text-text' : 'text-text-muted hover:text-text hover:bg-bg-muted')}
        >{label}</button>)}
        <span className="flex-1" />
        <button type="button" onClick={close} className="mb-1.5 border border-border rounded px-3 py-1 text-xs hover:bg-bg-emphasis cursor-pointer">Close</button>
      </div>
      {grayed && <div role="note" className="shrink-0 px-6 py-2 text-xs bg-bg-muted border-b border-border">
        This window holds a plain text file. The parts shown in gray are for Markdown documents and do nothing here.
      </div>}
      <div ref={page} tabIndex={0} role="tabpanel" aria-label={TABS.find(item => item.id === tab)?.label} className="flex-1 min-h-0 overflow-y-auto px-6 py-4 outline-none select-text">
        {tab === 'licenses' ? (
          licenses ? <div className="help-content">
            <h1>License Notices</h1>
            <p>PicoMarQ is free software under the MIT License. It is built on the work of others, whose notices follow PicoMarQ’s own.</p>
            <h2>PicoMarQ</h2>
            <pre className="help-license">{licenses.license}</pre>
            <h2>Software PicoMarQ is built on</h2>
            <pre className="help-license">{licenses.notices}</pre>
          </div> : <p className="text-text-muted">{problem ? `The license notices could not be read: ${problem}` : 'Reading the license notices…'}</p>
        ) : (
          <div
            className={cn('help-content', grayed && 'help-plain-text')}
            // A link in a help page goes nowhere: the pages are read here.
            onClick={event => { if ((event.target as HTMLElement).closest('a')) event.preventDefault(); }}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        )}
      </div>
    </div>
  </dialog>;
}
