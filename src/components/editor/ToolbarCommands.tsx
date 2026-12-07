import type { ComponentType } from 'react';
import type { Editor } from '@tiptap/react';
import * as I from '../icons';
import { mod, alt, shift, shortcut } from '../../lib/platform';

// Every command the toolbar can hold. The Insert and Format menus run the
// same commands (by id, through the editor's runCommand), so a command does
// the same thing wherever it is chosen.

type Glyph = ComponentType<{ className?: string }>;
function glyph(path: string): Glyph {
  return ({ className = 'w-4.5 h-4.5' }) => <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>;
}
const G = {
  underline: glyph('M6 4v8a6 6 0 0 0 12 0V4M4 21h16'),
  h5: glyph('M3 5v14M11 5v14M3 12h8M21 10h-6v5h4a2 2 0 0 1 0 4h-4'),
  h6: glyph('M3 5v14M11 5v14M3 12h8M21 10h-3a3 3 0 0 0-3 3v3a3 3 0 1 0 3-3h-3'),
  clear: glyph('M4 4h15M10 4l-4 15M3 19h6M15 15l6 6M21 15l-6 6'),
  indent: glyph('M3 4h18M3 20h18M10 8h11M10 16h11M3 9l4 3-4 3'),
  outdent: glyph('M3 4h18M3 20h18M10 8h11M10 16h11M7 9l-4 3 4 3'),
  undo: glyph('M9 5l-6 6 6 6M3 11h11a6 6 0 0 1 6 6v2'),
  redo: glyph('M15 5l6 6-6 6M21 11H10a6 6 0 0 0-6 6v2'),
  cut: glyph('M6 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6M8 11l12 9M8 16 20 4'),
  paste: glyph('M8 4H5v17h14V4h-3M8 2h8v5H8z'),
  select: glyph('M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M7 9h10M7 15h10'),
  spell: glyph('M3 14l4-10 4 10M4 11h6M12 16l4 4 6-8'),
  save: glyph('M3 3h15l3 3v15H3zM7 3v7h10V3M7 21v-7h10v7'),
  saveAs: glyph('M3 3h15l3 3v5M3 3v18h8M7 3v7h10V3M13 17l6-6 3 3-6 6-4 1z'),
  print: glyph('M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1'),
  reset: glyph('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M9 12h6'),
  colDelete: glyph('M3 3h18v18H3zM10 3v18M14 10l4 4M18 10l-4 4'),
  rowDelete: glyph('M3 3h18v18H3zM3 10h18M10 14l4 4M14 14l-4 4'),
  rowHeader: glyph('M3 3h18v18H3zM3 9h18M3 15h18M7 6h10'),
  colHeader: glyph('M3 3h18v18H3zM9 3v18M15 3v18M6 7v10'),
  tableDelete: glyph('M3 3h18v18H3zM3 9h18M9 3v18M12 12l6 6M18 12l-6 6'),
  // A letter with a spark: text put right. (Through 1.6.1 Apply Smart
  // Typography had the blockquote's icon.)
  typography: glyph('M3 20 8.5 6 14 20M5 15h7M18 3v5M15.5 5.5h5M19 12v3M17.5 13.5h3'),
  // Headings one under the other, each set in from the one above.
  outline: glyph('M4 5h16M8 10h12M8 15h12M12 20h8M4 9v2M8 14v2'),
  // A raised mark after a line of text, and the note at the foot.
  footnote: glyph('M3 9h11M3 14h8M17 4h2v6M17 10h4M3 20h18'),
  help: glyph('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8M12 16.5v.5'),
  embed: glyph('M3 5h18v14H3zM12 8v7M9 12l3 3 3-3'),
  extract: glyph('M3 5h18v14H3zM12 16V9M9 12l3-3 3 3'),
};

/** What a command needs to know about the window besides the editor. */
export interface ToolbarState {
  /** The Markdown Source view is open. */
  source: boolean;
  /** The outline is shown. */
  outline: boolean;
}
export interface ToolbarContext {
  editor: Editor;
  /** The Markdown Source view is open. */
  source: boolean;
  addLink: () => void;
  addImage: () => void;
  find: () => void;
  footnote: () => void;
  dispatch: (action: string) => void;
  editMath: (pos: number) => void;
}
export interface ToolbarCommand {
  id: string;
  label: string;
  category: string;
  icon: Glyph;
  run?: (c: ToolbarContext) => void;
  active?: (e: Editor, s: ToolbarState) => boolean;
  enabled?: (e: Editor) => boolean;
  menu?: string[];
  /** " (Ctrl+B)", added to the name in the tooltip. */
  shortcut?: string;
  /** Works in the Markdown Source view too. Every other command is for the formatted view. */
  source?: boolean;
}
const registry: ToolbarCommand[] = [];
let category = 'Text formatting';
/** Ctrl (or ⌘) with the given keys. */
const keys = (...parts: string[]) => shortcut(mod, ...parts);
function add(id: string, label: string, icon: Glyph, run: ToolbarCommand['run'], options: Pick<ToolbarCommand, 'active' | 'enabled' | 'source'> & { keys?: string } = {}) {
  const { keys: pressed, ...rest } = options;
  registry.push({ id, label, category, icon, run, ...rest, shortcut: pressed ? ` (${pressed})` : undefined });
}
const active = (name: string) => (e: Editor) => e.isActive(name);
const cmd = (action: string) => (c: ToolbarContext) => c.dispatch(action);

// In Markdown Source, Bold and Italic put the Markdown markers around the selection.
add('bold','Bold',I.BoldIcon,c=>{if(c.source)c.dispatch('bold');else c.editor.chain().focus().toggleBold().run()},{active:active('bold'),keys:keys('B'),source:true});
add('italic','Italic',I.ItalicIcon,c=>{if(c.source)c.dispatch('italic');else c.editor.chain().focus().toggleItalic().run()},{active:active('italic'),keys:keys('I'),source:true});
add('underline','Underline',G.underline,({editor:e})=>{e.chain().focus().toggleUnderline().run()},{active:active('underline'),keys:keys('U')});
add('strike','Strikethrough',I.StrikethroughIcon,({editor:e})=>{e.chain().focus().toggleStrike().run()},{active:active('strike'),keys:keys(shift,'S')});
add('inline-code','Inline Code',I.InlineCodeIcon,({editor:e})=>{e.chain().focus().toggleCode().run()},{active:active('code'),keys:keys('E')});
add('paragraph','Normal Paragraph',I.PilcrowIcon,({editor:e})=>{e.chain().focus().setParagraph().run()},{active:active('paragraph'),keys:keys(alt,'0')});
([I.Heading1Icon,I.Heading2Icon,I.Heading3Icon,I.Heading4Icon,G.h5,G.h6] as Glyph[]).forEach((icon,i)=>{
  const level = (i+1) as 1|2|3|4|5|6;
  add(`heading-${level}`,`Heading ${level}`,icon,({editor:e})=>{e.chain().focus().toggleHeading({level}).run()},{active:e=>e.isActive('heading',{level}),keys:keys(alt,String(level))});
});
add('clear-format','Clear Formatting',G.clear,({editor:e})=>{e.chain().focus().unsetAllMarks().clearNodes().run()});
category='Paragraphs and lists';
add('bullet','Bullet List',I.ListIcon,({editor:e})=>{e.chain().focus().toggleBulletList().run()},{active:active('bulletList'),keys:keys(shift,'8')});
add('numbered','Numbered List',I.ListOrderedIcon,({editor:e})=>{e.chain().focus().toggleOrderedList().run()},{active:active('orderedList'),keys:keys(shift,'7')});
add('task','Task List',I.CheckSquareIcon,({editor:e})=>{e.chain().focus().toggleTaskList().run()},{active:active('taskList'),keys:keys(shift,'9')});
add('quote','Blockquote',I.QuoteIcon,({editor:e})=>{e.chain().focus().toggleBlockquote().run()},{active:active('blockquote'),keys:keys(shift,'B')});
add('rule','Horizontal Rule',I.SeparatorIcon,({editor:e})=>{e.chain().focus().setHorizontalRule().run()});
const itemType=(e: Editor)=>e.isActive('taskItem')?'taskItem':'listItem';
add('indent','Increase List Indent',G.indent,({editor:e})=>{e.chain().focus().sinkListItem(itemType(e)).run()},{enabled:e=>e.can().sinkListItem(itemType(e)),keys:'Tab'});
add('outdent','Decrease List Indent',G.outdent,({editor:e})=>{e.chain().focus().liftListItem(itemType(e)).run()},{enabled:e=>e.can().liftListItem(itemType(e)),keys:shortcut(shift,'Tab')});
category='Insertion and technical writing';
add('link','Add Link',I.LinkIcon,c=>c.addLink(),{active:active('link'),keys:keys('K')});
add('unlink','Remove Link',I.LinkOffIcon,({editor:e})=>{e.chain().focus().extendMarkRange('link').unsetLink().run()},{enabled:active('link')});
add('image','Add Picture',I.ImageIcon,c=>c.addImage(),{source:true});
add('table','Insert Table',I.TableIcon,undefined,{active:active('table')});
add('footnote','Insert Footnote',G.footnote,c=>c.footnote(),{keys:keys(alt,'F')});
add('code-block','Code Block',I.CodeIcon,({editor:e})=>{e.chain().focus().toggleCodeBlock().run()},{active:active('codeBlock'),keys:keys(alt,'C')});
add('math','Math Formula',I.BlockMathIcon,({editor:e,editMath})=>{
  if(e.chain().focus().insertContent({type:'blockMath',attrs:{latex:'x'}}).run()) {
    const pos=e.state.selection.from; let best=-1; let distance=Infinity;
    e.state.doc.nodesBetween(Math.max(0,pos-3),Math.min(e.state.doc.content.size,pos+3),(node,p)=>{if(node.type.name==='blockMath' && Math.abs(pos-p)<distance){best=p;distance=Math.abs(pos-p)}});
    if(best>=0) editMath(best);
  }
});
add('mermaid','Mermaid Diagram',I.WorkflowIcon,({editor:e})=>{e.chain().focus().insertContent({type:'codeBlock',attrs:{language:'mermaid'},content:[{type:'text',text:'graph TD\n  A --> B'}]}).run()},{active:e=>e.isActive('codeBlock',{language:'mermaid'})});
add('embed-pictures','Embed Linked Pictures',G.embed,cmd('embed-pictures'));
add('extract-pictures','Move Embedded Pictures to Files',G.extract,cmd('extract-pictures'));
category='Table manipulation';
const inTable = { enabled: active('table') };
add('col-before','Add Column Before',I.ArrowLeftToLineIcon,({editor:e})=>{e.chain().focus().addColumnBefore().run()},inTable);
add('col-after','Add Column After',I.ArrowRightToLineIcon,({editor:e})=>{e.chain().focus().addColumnAfter().run()},inTable);
add('col-delete','Delete Column',G.colDelete,({editor:e})=>{e.chain().focus().deleteColumn().run()},inTable);
add('row-before','Add Row Above',I.ArrowUpToLineIcon,({editor:e})=>{e.chain().focus().addRowBefore().run()},inTable);
add('row-after','Add Row Below',I.ArrowDownToLineIcon,({editor:e})=>{e.chain().focus().addRowAfter().run()},inTable);
add('row-delete','Delete Row',G.rowDelete,({editor:e})=>{e.chain().focus().deleteRow().run()},inTable);
add('header-row','Toggle Header Row',G.rowHeader,({editor:e})=>{e.chain().focus().toggleHeaderRow().run()},inTable);
add('header-col','Toggle Header Column',G.colHeader,({editor:e})=>{e.chain().focus().toggleHeaderColumn().run()},inTable);
add('table-delete','Delete Table',G.tableDelete,({editor:e})=>{e.chain().focus().deleteTable().run()},inTable);
category='Editing';
// The toolbar buttons always mean the document ("document-undo"), wherever the caret is.
add('undo','Undo',G.undo,cmd('document-undo'),{enabled:e=>e.can().undo(),keys:keys('Z'),source:true});
add('redo','Redo',G.redo,cmd('document-redo'),{enabled:e=>e.can().redo(),keys:keys('Y'),source:true});
add('cut','Cut',G.cut,cmd('cut'),{keys:keys('X'),source:true});
add('copy','Copy',I.CopyIcon,cmd('copy'),{keys:keys('C'),source:true});
add('paste','Paste',G.paste,cmd('paste'),{keys:keys('V'),source:true});
add('select-all','Select All',G.select,cmd('selectAll'),{keys:keys('A'),source:true});
add('find','Find',I.SearchIcon,c=>c.find(),{keys:keys('F'),source:true});
add('replace','Replace',I.ReplaceIcon,cmd('replace'),{keys:keys('H'),source:true});
add('spelling','Recheck Spelling',G.spell,cmd('recheck-spelling'));
add('typography','Apply Smart Typography',G.typography,cmd('smart-typography'),{source:true});
category='File and application';
add('new','New Document',I.AddNoteIcon,cmd('new'),{keys:keys('N'),source:true});
add('open','Open Document',I.FolderIcon,cmd('open'),{keys:keys('O'),source:true});
add('save','Save',G.save,cmd('save'),{keys:keys('S'),source:true});
add('save-as','Save As',G.saveAs,cmd('save-as'),{keys:'F12',source:true});
add('print','Print',G.print,cmd('print'),{keys:keys('P'),source:true});
add('revert','Revert to Saved',I.RefreshCwIcon,cmd('revert'),{source:true});
add('source','Markdown Source',I.BracketsIcon,cmd('source'),{active:(_e,s)=>s.source,keys:keys(shift,'M'),source:true});
add('outline','Outline',G.outline,cmd('toggle-outline'),{active:(_e,s)=>s.outline,keys:keys(shift,'O'),source:true});
add('zoom-in','Zoom In',I.PlusIcon,cmd('zoom-in'),{keys:keys('Plus'),source:true});
add('zoom-out','Zoom Out',I.MinusIcon,cmd('zoom-out'),{keys:keys('Minus'),source:true});
add('zoom-reset','Actual Size',G.reset,cmd('zoom-reset'),{keys:keys('0'),source:true});
add('settings','Settings',I.SettingsIcon,cmd('settings'),{keys:keys(','),source:true});
add('theme','Appearance Settings',I.SwatchIcon,cmd('theme-settings'),{source:true});
add('help','User Guide',G.help,cmd('help-guide'),{keys:'F1',source:true});
category='Dropdown controls';
registry.push({id:'paragraph-menu',label:'Paragraph Type',category,icon:I.PilcrowIcon,menu:['paragraph',...Array.from({length:6},(_,i)=>`heading-${i+1}`)]},{id:'table-menu',label:'Table Tools',category,icon:I.TableIcon,menu:['col-before','col-after','col-delete','row-before','row-after','row-delete','header-row','header-col','table-delete'],enabled:active('table')},{id:'technical-menu',label:'Technical Writing',category,icon:I.CodeIcon,menu:['inline-code','code-block','math','mermaid']});
export const toolbarCommands = registry;
export const commandById = new Map(registry.map(c=>[c.id,c]));

/** Whether a command can be chosen now. In Markdown Source only the commands made for it can. */
export function commandEnabled(command: ToolbarCommand, editor: Editor, state: ToolbarState): boolean {
  if (state.source) return command.source === true;
  return command.enabled?.(editor) !== false;
}
/** Whether a command shows as switched on (Bold with the caret in bold text, Outline while it is shown). */
export function commandActive(command: ToolbarCommand, editor: Editor, state: ToolbarState): boolean {
  // In Markdown Source the text has no formatting of its own to report.
  if (state.source && command.id !== 'source' && command.id !== 'outline') return false;
  return command.active?.(editor, state) === true;
}
export function formatBarStateKey(editor: Editor, layout: string[], state: ToolbarState): string {
  return layout.flatMap(id=>{const c=commandById.get(id); return c?.menu ? [id,...c.menu] : [id]}).map(id=>{const c=commandById.get(id);return c?`${commandActive(c,editor,state)?1:0}${commandEnabled(c,editor,state)?1:0}`:'00'}).join('');
}
/** What the Insert and Format menus show: the commands that are switched on and the ones that cannot be chosen. */
export function menuState(editor: Editor, state: ToolbarState): { active: string[]; disabled: string[] } {
  const commands = registry.filter(c => !c.menu);
  return {
    active: commands.filter(c => commandActive(c, editor, state)).map(c => c.id),
    disabled: commands.filter(c => !commandEnabled(c, editor, state)).map(c => c.id),
  };
}
