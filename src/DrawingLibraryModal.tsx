import { useEffect, useRef, useState } from 'react'
import { X, Plus, Copy, Trash2 } from 'lucide-react'
import type { DrawingLibrary as Library } from './drawingLibrary'

export function DrawingLibrary({library,onClose,onOpen,onCreate,onRename,onDuplicate,onDelete}:{library:Library;onClose:()=>void;onOpen:(id:string)=>void;onCreate:(title:string)=>void;onRename:(id:string,title:string)=>void;onDuplicate:(id:string)=>void;onDelete:(id:string)=>void}) {
 const dialog=useRef<HTMLDialogElement>(null),[title,setTitle]=useState(''),[deleting,setDeleting]=useState<string|null>(null)
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;dialog.current?.showModal();return()=>previous?.focus()},[])
 return <dialog ref={dialog} className="drawing-library" aria-labelledby="drawings-title" onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();onClose()}}>
 <header><div><h2 id="drawings-title">My drawings</h2><p>Saved in this browser on this device. Export JSON for a backup.</p></div><button className="icon-button" aria-label="Close drawing library" onClick={onClose}><X size={20}/></button></header>
 <form onSubmit={e=>{e.preventDefault();onCreate(title.trim()||'Untitled circuit')}}><input autoFocus aria-label="New drawing name" placeholder="Name your new circuit…" value={title} onChange={e=>setTitle(e.target.value)}/><button className="primary-button" type="submit"><Plus size={16}/> New drawing</button></form>
 <div className="drawing-list">{[...library.drawings].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(d=><article key={d.id} data-drawing-id={d.id} className={d.id===library.activeId?'current':''}>
 <div className="drawing-details"><input aria-label={`Rename ${d.diagram.title}`} key={`${d.id}-${d.diagram.title}`} defaultValue={d.diagram.title} onBlur={e=>{const name=e.target.value.trim();if(name&&name!==d.diagram.title)onRename(d.id,name);else e.target.value=d.diagram.title}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/><p>{d.diagram.components.length} components · {d.diagram.cables.length} cables · {new Date(d.updatedAt).toLocaleString()}{d.id===library.activeId?' · Current drawing':''}</p></div>
 <div className="drawing-actions"><button className="outline-button" onClick={()=>onOpen(d.id)}>Open</button><button className="icon-button" aria-label={`Duplicate ${d.diagram.title}`} onClick={()=>onDuplicate(d.id)}><Copy size={17}/></button><button className="icon-button" aria-label={`Delete ${d.diagram.title}`} onClick={()=>setDeleting(d.id)}><Trash2 size={17}/></button></div>
 {deleting===d.id&&<div className="drawing-delete"><span>Delete “{d.diagram.title}” from this device?</span><button className="danger-button" onClick={()=>{onDelete(d.id);setDeleting(null)}}>Delete drawing</button><button className="quiet-button" onClick={()=>setDeleting(null)}>Cancel</button></div>}
 </article>)}</div>
 </dialog>
}
