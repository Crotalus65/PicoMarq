import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTheme } from '../../context/ThemeContext';
import { invoke } from '../../lib/desktop';
import { commandById, toolbarCommands } from './ToolbarCommands';
import layouts from '../../../desktop/toolbar-layouts.json';

const button = 'border border-border rounded px-3 py-1.5 hover:bg-bg-emphasis disabled:opacity-40 disabled:cursor-not-allowed text-xs';
function Item({id}:{id:string}) {
  const command=commandById.get(id); const Icon=command?.icon;
  return <><span className="shrink-0 w-5 flex justify-center">{Icon?<Icon className="w-4 h-4"/>:id==='separator'?'│':'↔'}</span><span>{command?.label??(id==='separator'?'Separator':'Flexible space')}</span></>;
}
export function ToolbarCustomizer({close}:{close:()=>void}) {
  const {toolbarLayout,saveToolbarLayout,toolbarIconScale}=useTheme();
  const [items,setItems]=useState([...toolbarLayout]);
  const [query,setQuery]=useState('');
  const [available,setAvailable]=useState('');
  const [selected,setSelected]=useState(-1);
  const [busy,setBusy]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const drag=useRef<number|null>(null);
  useEffect(()=>{dialog.current?.showModal()},[]);
  const append=(id:string)=>{if(items.length>=128||(!['separator','space'].includes(id)&&items.includes(id)))return;setItems([...items,id]);setSelected(items.length)};
  const remove=()=>{if(selected<0)return;setItems(items.filter((_,i)=>i!==selected));setSelected(Math.min(selected,items.length-2))};
  const move=(from:number,to:number)=>{if(from<0||to<0||to>=items.length)return;const next=[...items];next.splice(to,0,...next.splice(from,1));setItems(next);setSelected(to)};
  const replace=(next:string[])=>{setItems([...next]);setSelected(-1)};
  const operation=async(fn:()=>Promise<void>)=>{setBusy(true);try{await fn()}catch(error){toast.error(String(error))}finally{setBusy(false)}};
  const shown=toolbarCommands.filter(c=>!items.includes(c.id)&&`${c.label} ${c.category}`.toLowerCase().includes(query.toLowerCase()));
  return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close()}} aria-label="Customize Toolbar" className="m-auto rounded-lg bg-bg text-text border border-border p-0 w-[min(840px,95vw)] max-h-[94vh] shadow-xl backdrop:bg-black/40">
    <div className="p-4 flex flex-col gap-3 text-sm">
      <h2 className="font-semibold text-base">Customize Toolbar</h2>
      <div className="text-xs text-text-muted">Choose commands, drag to reorder, or use the movement buttons. Apply saves the layout for all windows. Cancel (or Esc) leaves the toolbar as it was.</div>
      <div className="border border-border rounded flex flex-wrap items-center gap-x-1 px-2 min-h-9" data-formatting-toolbar data-icon-size={toolbarIconScale} aria-label="Toolbar preview">{items.map((id,i)=>{const Icon=commandById.get(id)?.icon;return id==='separator'?<div key={i} className="h-5 w-px border-l border-border mx-2 shrink-0"/>:id==='space'?<div key={i} className="flex-1 min-w-4"/>:Icon?<span key={i} title={commandById.get(id)?.label} className="h-7 w-7 shrink-0 flex items-center justify-center"><Icon className="w-4.5 h-4.5"/></span>:null})}</div>
      <div className="grid grid-cols-2 gap-3 min-h-0">
        <div className="min-w-0"><h3 className="mb-1 font-medium">Available commands</h3><input aria-label="Search commands" placeholder="Search commands…" className="w-full px-2 py-1 border border-border rounded bg-bg" value={query} onChange={e=>setQuery(e.target.value)}/><div className="border border-border rounded mt-2 h-[min(34vh,300px)] overflow-auto p-1" role="listbox" aria-label="Available commands">{[...new Set(shown.map(c=>c.category))].map(category=><div key={category}><div className="text-xs text-text-muted px-2 py-1">{category}</div>{shown.filter(c=>c.category===category).map(c=><button key={c.id} role="option" aria-selected={available===c.id} className={`w-full text-left flex items-center gap-2 px-2 py-1 rounded ${available===c.id?'bg-bg-emphasis':'hover:bg-bg-muted'}`} onClick={()=>setAvailable(c.id)} onDoubleClick={()=>append(c.id)}><Item id={c.id}/></button>)}</div>)}</div></div>
        <div className="min-w-0"><h3 className="mb-1 font-medium">Current toolbar</h3><div className="text-xs text-text-muted py-1.5">Drag to change order</div><div className="border border-border rounded mt-2 h-[min(34vh,300px)] overflow-auto p-1" role="listbox" aria-label="Current toolbar">{items.map((id,i)=><button key={`${id}:${i}`} role="option" aria-selected={selected===i} draggable onDragStart={e=>{drag.current=i;e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move'}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(drag.current!==null)move(drag.current,i);drag.current=null}} onDragEnd={()=>{drag.current=null}} onClick={()=>setSelected(i)} onDoubleClick={()=>{setItems(items.filter((_,j)=>j!==i));setSelected(-1)}} className={`w-full flex gap-2 items-center px-2 py-1 rounded text-left ${selected===i?'bg-bg-emphasis':'hover:bg-bg-muted'}`}><span className="text-text-muted">⋮⋮</span><Item id={id}/></button>)}</div></div>
      </div>
      <div className="flex flex-wrap gap-2"><button className={button} disabled={!available||items.includes(available)||items.length>=128} onClick={()=>append(available)}>Add command</button><button className={button} disabled={selected<0} onClick={remove}>Remove</button><button className={button} disabled={selected<=0} onClick={()=>move(selected,selected-1)}>Move up</button><button className={button} disabled={selected<0||selected>=items.length-1} onClick={()=>move(selected,selected+1)}>Move down</button><button className={button} disabled={items.length>=128} onClick={()=>append('separator')}>Add separator</button><button className={button} disabled={items.length>=128} onClick={()=>append('space')}>Add flexible space</button></div>
      <div className="flex gap-2 flex-wrap border-t border-border pt-3"><button className={button} disabled={busy} onClick={()=>operation(async()=>{const result=await invoke<string[]|null>('load_toolbar');if(result)replace(result)})}>Load toolbar…</button><button className={button} disabled={busy} onClick={()=>operation(async()=>{await invoke('save_toolbar',{items})})}>Save toolbar…</button><select aria-label="Toolbar presets" className={button+' bg-bg'} value="" onChange={e=>{const key=e.target.value as keyof typeof layouts.presets;if(key)replace(layouts.presets[key])}}><option value="">Presets…</option>{Object.keys(layouts.presets).map(k=><option key={k}>{k}</option>)}</select><button className={button} onClick={()=>replace(layouts.default)}>Reset to default</button><span className="flex-1"/><button className={button} disabled={busy} onClick={close}>Cancel</button><button className={button+' font-semibold bg-bg-emphasis'} disabled={busy} onClick={()=>operation(async()=>{await saveToolbarLayout(items);close()})}>Apply</button></div>
    </div>
  </dialog>;
}
