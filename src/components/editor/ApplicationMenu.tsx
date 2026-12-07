import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { errorText, invoke } from '../../lib/desktop';
import { cn } from '../../lib/utils';

// The menus, with the letter that opens each with Alt. Insert and Format
// belong to Markdown documents: a text file has nothing to format.
const MARKDOWN_MENUS = [
  { id: 'file', label: 'File', key: 'f' },
  { id: 'edit', label: 'Edit', key: 'e' },
  { id: 'view', label: 'View', key: 'v' },
  { id: 'insert', label: 'Insert', key: 'i' },
  { id: 'format', label: 'Format', key: 'o' },
  { id: 'help', label: 'Help', key: 'h' },
] as const;
const TEXT_MENUS = MARKDOWN_MENUS.filter(menu => menu.id !== 'insert' && menu.id !== 'format');

/** What the menus show as switched on and as out of reach, asked for when a menu opens. */
export interface MenuState {
  source: boolean;
  outline: boolean;
  active: string[];
  disabled: string[];
}

export function ApplicationMenu({ active = true, plainText = false, getState }: { active?: boolean; plainText?: boolean; getState?: () => MenuState }) {
  const menus = plainText ? TEXT_MENUS : MARKDOWN_MENUS;
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const lastInput = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const opening = useRef(false);
  const stateRef = useRef(getState);
  stateRef.current = getState;
  const showMenu = useCallback(async (index: number) => {
    if (opening.current) return;
    const button = buttons.current[index];
    if (!button) return;
    const bounds = button.getBoundingClientRect();
    // Native clipboard menu items act on the last focused editing control.
    lastInput.current?.focus({ preventScroll: true });
    opening.current = true;
    setOpen(index);
    try {
      await invoke('app_menu', { menu: menus[index].id, x: bounds.left, y: bounds.bottom, state: stateRef.current?.() });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      opening.current = false;
      setOpen(null);
    }
  }, [menus]);
  useEffect(() => {
    if (!active) return;
    const focus = (event: FocusEvent) => {
      const element = event.target;
      if (element instanceof HTMLElement && element.matches('input, textarea, [contenteditable="true"]')) lastInput.current = element;
    };
    const key = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (document.querySelector('dialog[open]')) return;
      const index = menus.findIndex(menu => menu.key === event.key.toLowerCase());
      if (index >= 0) { event.preventDefault(); void showMenu(index); }
    };
    document.addEventListener('focusin', focus);
    window.addEventListener('keydown', key);
    const stop = window.desktop?.onCommand(command => {
      if (document.querySelector('dialog[open]')) return;
      const index = menus.findIndex(menu => command.action === `menu-${menu.id}`);
      if (index >= 0) void showMenu(index);
    });
    return () => { stop?.(); document.removeEventListener('focusin', focus); window.removeEventListener('keydown', key); };
  }, [showMenu, active, menus]);
  return <nav aria-label="Application menus" className="flex items-center h-8 gap-0.5 select-none">
    {menus.map((menu, index) => <button
      key={menu.id}
      ref={element => { buttons.current[index] = element; }}
      type="button"
      aria-haspopup="menu"
      aria-expanded={open === index}
      onMouseDown={event => event.preventDefault()}
      onClick={() => void showMenu(index)}
      onKeyDown={event => {
        if (event.key === 'ArrowDown') { event.preventDefault(); void showMenu(index); }
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          buttons.current[(index + (event.key === 'ArrowRight' ? 1 : menus.length - 1)) % menus.length]?.focus();
        }
      }}
      className={cn('h-7 px-2 text-xs text-text rounded hover:bg-bg-emphasis focus-visible:outline focus-visible:outline-accent', open === index && 'bg-bg-emphasis')}
    >{menu.label}</button>)}
  </nav>;
}
