import { useState } from 'react';
import type { Editor as TiptapEditor } from '@tiptap/react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ToolbarButton, Tooltip } from '../ui';
import { cn } from '../../lib/utils';
import { useTheme } from '../../context/ThemeContext';
import { commandById, commandActive, commandEnabled, type ToolbarContext, type ToolbarState } from './ToolbarCommands';

// GridPicker component for table insertion
interface GridPickerProps {
  onSelect: (rows: number, cols: number) => void;
}

function GridPicker({ onSelect }: GridPickerProps) {
  const [hovered, setHovered] = useState({ row: 3, col: 3 });

  return (
    <>
      <div className="grid grid-cols-5 gap-1">
        {Array.from({ length: 25 }).map((_, i) => {
          const row = Math.floor(i / 5) + 1;
          const col = (i % 5) + 1;
          const isHighlighted = row <= hovered.row && col <= hovered.col;

          return (
            <button type="button" aria-label={`Insert ${row} × ${col} table`}
              key={i}
              className={cn(
                "w-5.5 h-5.5 border rounded cursor-pointer transition-colors",
                isHighlighted
                  ? "bg-accent/20 border-accent/50"
                  : "border-border hover:border-accent/50",
              )}
              onFocus={() => setHovered({ row, col })}
              onMouseEnter={() => setHovered({ row, col })}
              onClick={() => onSelect(row, col)}
            />
          );
        })}
      </div>
      <p className="text-xs text-center mt-2 text-text-muted">
        {hovered.row} × {hovered.col} table
      </p>
    </>
  );
}

interface FormatBarProps {
  editor: TiptapEditor | null;
  /** What the commands act through, besides the editor. */
  context: Omit<ToolbarContext, "editor">;
  state: ToolbarState;
  onCustomize: () => void;
}
// The toolbar. It stays in place in Markdown Source, where the commands that
// act on formatted text are grayed out (through 1.6.1 the whole toolbar went
// away there, and with it Save, Find and the rest). Buttons that do not fit
// in one row go on to the next (they used to scroll out of sight).
export function FormatBar({ editor, context, state, onCustomize }: FormatBarProps) {
  const { toolbarIconScale, toolbarLayout, toolbarAlignment } = useTheme();
  if (!editor) return null;
  return <div data-formatting-toolbar data-icon-size={toolbarIconScale} role="toolbar" aria-label="Toolbar"
    style={{ justifyContent: toolbarAlignment === 'center' ? 'center' : toolbarAlignment === 'right' ? 'flex-end' : 'flex-start' }}
    className="min-h-8 flex flex-wrap items-center gap-x-1 px-3 border-b border-border"
    onContextMenu={e => { e.preventDefault(); onCustomize(); }}>
    <CommandButtons editor={editor} context={context} state={state} items={toolbarLayout}/>
  </div>;
}

export interface ButtonProps extends Omit<FormatBarProps, 'onCustomize' | 'editor'> {
  editor: TiptapEditor;
}

export function CommandButtons({ editor, context, state, items }: ButtonProps & { items: string[] }) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const ctx: ToolbarContext = { editor, ...context };
  return <>{items.map((id, index) => {
    if (id === 'separator') return <div key={index} className="w-px h-4.5 border-l border-border mx-2 shrink-0"/>;
    if (id === 'space') return <div key={index} className="flex-1 min-w-0"/>;
    const command = commandById.get(id);
    if (!command) return null;
    const Icon = command.icon;
    const title = command.label + (command.shortcut ?? '');
    const isActive = commandActive(command, editor, state);
    const props = {
      'data-command': id,
      'aria-pressed': command.active ? isActive : undefined,
      disabled: !commandEnabled(command, editor, state),
      className: 'disabled:opacity-40 disabled:cursor-not-allowed',
      isActive,
    };
    const icon = <Icon className="w-4.5 h-4.5 stroke-[1.5]"/>;
    if (id !== 'table' && !command.menu) {
      return <ToolbarButton key={id} {...props} title={title} aria-label={title}
        onMouseDown={e => e.preventDefault()} onClick={() => command.run?.(ctx)}>{icon}</ToolbarButton>;
    }
    return <DropdownMenu.Root key={id} open={openMenu === id} onOpenChange={open => setOpenMenu(open ? id : null)}>
      <Tooltip content={title}>
        <DropdownMenu.Trigger asChild>
          <ToolbarButton {...props} disabled={props.disabled || state.source} aria-label={command.label}>{icon}</ToolbarButton>
        </DropdownMenu.Trigger>
      </Tooltip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="p-2.5 bg-bg border border-border rounded-md shadow-lg z-50"
          onCloseAutoFocus={e => e.preventDefault()}>
          {id === 'table' ? <GridPicker onSelect={(rows, cols) => {
            editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
            setOpenMenu(null);
          }}/> : command.menu?.map(item => {
            const c = commandById.get(item)!;
            const MenuIcon = c.icon;
            return <DropdownMenu.Item key={item} disabled={!commandEnabled(c, editor, state)}
              className="flex gap-2 items-center text-xs px-2 py-1.5 rounded cursor-pointer outline-none data-[highlighted]:bg-bg-emphasis data-[disabled]:opacity-40"
              onSelect={() => c.run?.(ctx)}>
              <MenuIcon className="w-4 h-4"/><span>{c.label}</span>
              {c.shortcut && <span className="ml-auto pl-6 text-text-muted">{c.shortcut.trim().slice(1,-1)}</span>}
            </DropdownMenu.Item>;
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>;
  })}</>;
}
