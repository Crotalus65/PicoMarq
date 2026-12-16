import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useTheme, ibmPlexMonoFamily } from '../../context/ThemeContext';
import type { OutlineEntry } from '../../lib/outline';
import { fitPanels, openTab, panelWidth, panelTitles, sectionTitles, groups, opposite, restorePanels,
  restoreSections, type Group, type Panels, type Side, type Tab } from '../../lib/panels';
import { ArrowUpIcon, ArrowDownIcon, ChevronDownIcon, ChevronRightIcon, XIcon } from '../icons';
import { commandActive, commandById, commandEnabled, toolbarCommands } from './ToolbarCommands';
import { CommandButtons, type ButtonProps } from './FormatBar';
import { Outline } from './Outline';
import './Panels.css';

const tabs = Object.keys(panelTitles) as Tab[];
const tabIcons = { outline: 'outline', control: 'settings', source: 'source', styles: 'paragraph' };

export function usePanels(session: Panels | undefined, plain: boolean) {
  const { panelDefaults, setPanelDefaults, outlineOpen } = useTheme();
  const [value, setValue] = useState(() => restorePanels(session ?? panelDefaults, outlineOpen));
  const [viewport, setViewport] = useState(window.innerWidth);
  useEffect(() => {
    if (plain) return;
    const resize = () => setViewport(window.innerWidth);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [plain]);
  const widths = plain ? { left: 0, right: 0 } : fitPanels(value, viewport);
  const shown = (tab: Tab) => (widths.left > 0 && value.left.tab === tab) || (widths.right > 0 && value.right.tab === tab);
  function change(next: Panels, save = true) {
    setValue(next);
    if (save) setPanelDefaults(next);
  }
  const select = (side: Side, tab: Tab) => change(openTab(value, side, tab));
  const toggle = (side: Side) => widths[side]
    ? change({ ...value, [side]: { ...value[side], open: false }, preferred: opposite(side) })
    : select(side, value[side].tab);
  function resize(side: Side, proposed: number, save: boolean) {
    const width = panelWidth(proposed);
    const next = { ...value, [side]: { ...value[side], width }, preferred: side };
    const fitted = fitPanels(next, viewport);
    change({ ...next, [side]: { ...next[side], width: fitted[side] || width } }, save);
  }
  function toggleOutline() {
    const side = value.right.tab === 'outline' ? 'right' : 'left';
    if (shown('outline')) toggle(side);
    else select(value[side].tab === 'outline' || !value.left.open || value.right.open ? side : 'right', 'outline');
  }
  return { widths, value, shown, select, toggle, resize, toggleOutline };
}

interface DockProps extends ButtonProps {
  side: Side;
  panels: ReturnType<typeof usePanels>;
  entries: OutlineEntry[];
  current: number;
  onGo: (index: number) => void;
  source?: string;
  scrollRef: RefObject<HTMLDivElement | null>;
  readSource: () => string;
  onEdit: () => void;
}

export function PanelDock(props: DockProps) {
  const { side, panels, editor, context, state, entries, current, onGo } = props;
  const width = panels.widths[side];
  const tab = panels.value[side].tab;
  const drag = useRef<{ x: number; width: number } | null>(null);
  const direction = side === 'left' ? 1 : -1;
  const move = (x: number, done: boolean) => {
    if (drag.current) panels.resize(side, drag.current.width + direction * (x - drag.current.x), done);
    if (done) drag.current = null;
  };
  const label = (width ? 'Hide ' : 'Show ') + side + ' panel';
  const buttons = { editor, context, state };
  return (
    <div className="panel-dock" data-side={side}>
      {width > 0 && (
        <aside className="panel-body" style={{ width }} aria-label={side + ' panel'}>
          <div className="panel-tabs" role="tablist" aria-label={side + ' panel views'}>
            {tabs.map(id => {
              const Icon = commandById.get(tabIcons[id])!.icon;
              return <button type="button" role="tab" key={id} aria-selected={id === tab}
                aria-label={panelTitles[id]} title={panelTitles[id]} data-tab={id}
                onMouseDown={e => e.preventDefault()} onClick={() => panels.select(side, id)}
                onKeyDown={e => {
                  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                  e.preventDefault();
                  const next = tabs[(tabs.indexOf(id) + (e.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length];
                  panels.select(side, next);
                  e.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[data-tab=' + next + ']')?.focus();
                }}>
                <Icon className="w-4.5 h-4.5 stroke-[1.6]"/>
              </button>;
            })}
          </div>
          <div className="panel-title">
            <span>{panelTitles[tab]}</span>
            <button type="button" title={label} aria-label={label} onMouseDown={e => e.preventDefault()} onClick={() => panels.toggle(side)}>
              <XIcon className="w-3.5 h-3.5"/>
            </button>
          </div>
          <div className="panel-view" role="tabpanel" aria-label={panelTitles[tab]}>
            {tab === 'outline' && <Outline editor={editor} source={state.source} entries={entries} current={current} onGo={onGo} />}
            {tab === 'control' && <ControlPanel {...buttons}/>}
            {tab === 'styles' && <Styles {...buttons}/>}
            {tab === 'source' && <SourcePanel {...props}/>}
          </div>
        </aside>
      )}
      <div className="panel-edge">
        {width > 0 && <div className="panel-grip" role="separator" tabIndex={0} aria-orientation="vertical"
          aria-label={'Resize ' + side + ' panel'} aria-valuenow={width} aria-valuemin={200} aria-valuemax={640}
          onPointerDown={e => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, width };
          }}
          onPointerMove={e => move(e.clientX, false)}
          onPointerUp={e => move(e.clientX, true)}
          onPointerCancel={() => { drag.current = null; }}
          onKeyDown={e => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            e.preventDefault();
            panels.resize(side, width + direction * (e.key === 'ArrowRight' ? 12 : -12), true);
          }} />}
        <button type="button" className="panel-caret" aria-expanded={!!width} title={label} aria-label={label}
          onMouseDown={e => e.preventDefault()} onClick={() => panels.toggle(side)}>
          <ChevronRightIcon className="w-3.5 h-3.5 stroke-[2.5]"/>
        </button>
      </div>
    </div>
  );
}

const categoryGroups: Record<string, Group> = {
  'Text formatting': 'text',
  'Paragraphs and lists': 'special',
  'Insertion and technical writing': 'special',
  'Table manipulation': 'tables',
  'Editing': 'editing',
  'File and application': 'file',
};
const items = new Map(groups.map(group => [group, toolbarCommands.filter(c =>
  !c.menu && (c.id === 'table' ? 'tables' : categoryGroups[c.category]) === group).map(c => c.id)]));

function ControlPanel(props: ButtonProps) {
  const { controlSections, setControlSections } = useTheme();
  const { order, closed } = restoreSections(controlSections);
  function move(index: number, step: number) {
    const next = [...order];
    next.splice(index + step, 0, ...next.splice(index, 1));
    setControlSections({ order: next, closed });
  }
  return <div data-control-panel className="panel-scroll">
    {order.map((id, index) => {
      const title = sectionTitles[id], folded = closed.includes(id);
      const Caret = folded ? ChevronRightIcon : ChevronDownIcon;
      return <section key={id} data-group={id} aria-label={title}>
        <div className="panel-group" onMouseDown={e => e.preventDefault()}>
          <button type="button" aria-expanded={!folded} onClick={() => setControlSections({
            order, closed: folded ? closed.filter(item => item !== id) : [...closed, id],
          })}>
            <Caret className="w-3.5 h-3.5"/>{title}
          </button>
          {[-1, 1].map(step => {
            const Icon = step === -1 ? ArrowUpIcon : ArrowDownIcon;
            const label = 'Move ' + title + (step === -1 ? ' up' : ' down');
            return <button type="button" key={step} aria-label={label} title={label}
              disabled={!order[index + step]} onClick={() => move(index, step)}>
              <Icon className="w-3.5 h-3.5"/>
            </button>;
          })}
        </div>
        {!folded && <div className="panel-commands" role="toolbar" aria-label={title}>
          <CommandButtons {...props} items={items.get(id)!}/>
        </div>}
      </section>;
    })}
  </div>;
}

const styles = {
  Paragraph: ['paragraph', 'heading-1', 'heading-2', 'heading-3', 'heading-4', 'heading-5', 'heading-6', 'quote', 'code-block', 'numbered', 'bullet', 'task'],
  Character: ['bold', 'italic', 'underline', 'strike', 'inline-code'],
};
function Styles({ editor, state, context }: ButtonProps) {
  return <div data-styles className="panel-scroll">
    {Object.entries(styles).map(([title, ids]) => <section key={title} aria-label={title}>
      <div className="style-label">{title}</div>
      {ids.map(id => {
        const c = commandById.get(id)!;
        const active = commandActive(c, editor, state) && (id !== 'paragraph' ||
          !['bulletList', 'orderedList', 'taskList', 'blockquote'].some(type => editor.isActive(type)));
        return <button type="button" key={id} data-style={id} aria-label={c.label} aria-pressed={active}
          title={c.label + (c.shortcut ?? '')} disabled={!commandEnabled(c, editor, state)}
          onMouseDown={e => e.preventDefault()} onClick={() => c.run?.({ editor, ...context })}>
          <span>{c.label}</span>
        </button>;
      })}
    </section>)}
  </div>;
}

// The side view reads the same draft that Save would write. Keep it out of the
// editing surface and skip serialization entirely when this tab is closed.
function SourcePanel({ editor, source, readSource, scrollRef, onEdit }: DockProps) {
  const [text, setText] = useState(() => source ?? readSource());
  const preview = useRef<HTMLTextAreaElement>(null);
  const read = useRef(readSource);
  read.current = readSource;
  useEffect(() => {
    if (source !== undefined) return;
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setText(read.current()), 100);
    };
    refresh();
    editor.on('update', refresh);
    return () => { editor.off('update', refresh); window.clearTimeout(timer); };
  }, [editor, source]);
  const editable = source !== undefined;
  const synchronize = useCallback((from: HTMLElement, to: HTMLElement) => {
    const remaining = from.scrollHeight - from.clientHeight;
    const progress = remaining > 0 ? from.scrollTop / remaining : 0;
    to.scrollTop = progress * (to.scrollHeight - to.clientHeight);
  }, []);
  useEffect(() => {
    const container = scrollRef.current;
    const main = editable ? container?.querySelector('textarea') : container;
    const side = preview.current;
    if (!main || !side) return;
    let ignore: { target: HTMLElement; top: number } | undefined;
    let frame = 0;
    function follow(from: HTMLElement, to: HTMLElement) {
      if (ignore?.target === from && Math.abs(ignore.top - from.scrollTop) < 1) return;
      synchronize(from, to);
      ignore = { target: to, top: to.scrollTop };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { ignore = undefined; });
    }
    const forward = () => follow(main, side);
    const backward = () => follow(side, main);
    const observer = new ResizeObserver(forward);
    observer.observe(side);
    main.addEventListener('scroll', forward);
    side.addEventListener('scroll', backward);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      main.removeEventListener('scroll', forward);
      side.removeEventListener('scroll', backward);
    };
  }, [scrollRef, editable, synchronize]);
  return <div data-source-panel>
    <div className="source-options">
      <span>Read only</span>
      <button type="button" onClick={onEdit} title="Toggle Markdown Source (Ctrl+Shift+M)">
        {editable ? 'Formatted view' : 'Edit source'}
      </button>
    </div>
    <textarea ref={preview} aria-label="Markdown source preview" readOnly spellCheck={false} dir="auto"
      style={{ fontFamily: ibmPlexMonoFamily }} value={source ?? text}/>
  </div>;
}
