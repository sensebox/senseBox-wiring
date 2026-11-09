import { CableEditor } from './CableEditor'
import { DrawingLibrary } from './DrawingLibraryModal'
import { blankDiagram, drawingLibraryKey, readDrawingLibrary, updateActiveDrawing } from './drawingLibrary'
import type { DrawingLibrary as LibraryState } from './drawingLibrary'
import { downloadComponent, importComponentFile } from './componentFile'
import { ComponentEditor } from './ComponentEditor'
import { useCallback, useId, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react'
import { Type, ArrowUpRight, Magnet, ArrowDownToLine, ChevronDown, CircleHelp, Code2, Download, FileJson, Grid3X3, ImagePlus, Layers3, Menu, MousePointer2, Plus, RotateCw, Search, Trash2, Undo2, Redo2, Upload, Waypoints, X, ZoomIn, ZoomOut, LocateFixed, PlugZap, Pencil, Move } from 'lucide-react'
import { AnnotationShape } from './annotations'
import { gridSize, moveAnnotation, snapValue, validAnnotations } from './annotationModel'
import type { Annotation } from './annotationModel'
import { cableGeometry, cableWireColors, wireColors } from './wiring'
import { cableTopologyError, connectionError, portOccupied } from './connections'
import { mountedComponents, xbeeMount } from './mounting'
import { embedImages, embedLabelFont } from './imageExport'
import { builtins, componentFace, visibleSide, compatible, connectorDirection, connectorPosition, example, kindColor, kinds, labelSizeOf, scale, sizeOf, uid } from './model'
import type { ComponentDef, Connector, Diagram, Endpoint, Placed } from './model'

type Selection = { kind:'component'|'cable'|'annotation'; id:string } | null
type View = { x:number; y:number; w:number; h:number }
type Drag = { kind:'component'|'annotation'; id:string; point:{x:number;y:number}; original:{x:number;y:number}; changed:boolean; before:Diagram; handle?:'start'|'end' } | {kind:'pan'; point:{x:number;y:number}; original:View}
const initialView: View = {x:0,y:0,w:1200,h:760}
const projectStorage = 'sensebox-wiring-project-v1'
const catalogStorage = 'sensebox-wiring-catalog-v1'
function loadProject():Diagram { try { const x = JSON.parse(localStorage.getItem(projectStorage) ?? 'null'); if(x?.version===1 && Array.isArray(x.components) && Array.isArray(x.cables)&&validAnnotations(x.annotations)) return x }catch{} return example }
function loadCatalog():ComponentDef[]{try{const x=JSON.parse(localStorage.getItem(catalogStorage)??'[]');return Array.isArray(x)?x.filter((v:ComponentDef)=>v?.custom&&v.id&&Array.isArray(v.connectors)):[]}catch{return []}}
function saveBlob(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function safeFile(name:string){return (name.trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-|-$/g,'')||'diagram')}
function BoardArtwork({def}:{def:ComponentDef}){
 const clipId=useId()
 const {w,h}=sizeOf(def)
 if(def.image && def.imageFrame) {
   const f=def.imageFrame
   return <svg x={-w/2} y={-h/2} width={w} height={h} viewBox={`${f.x} ${f.y} ${f.cropWidth} ${f.cropHeight}`} preserveAspectRatio="none" overflow="hidden">
     {def.imageOutline&&<defs><clipPath id={clipId}><polygon points={def.imageOutline.map(p=>`${p.x},${p.y}`).join(' ')}/></clipPath></defs>}
     <image href={def.image} width={f.width} height={f.height} clipPath={def.imageOutline?`url(#${clipId})`:undefined}><title>{def.name}</title></image>
   </svg>
 }
 if(def.image) return <image href={def.image} x={-w/2} y={-h/2} width={w} height={h} preserveAspectRatio="none"/>
 return <g>
   <rect x={-w/2} y={-h/2} width={w} height={h} rx="6" fill={def.color} stroke="#12567a" strokeWidth="2" />
   {[[.08,.08],[.92,.08],[.08,.92],[.92,.92]].map(([x,y],i)=><g key={i}><circle cx={(x-.5)*w} cy={(y-.5)*h} r={Math.min(5,w*.045)} fill="#d5e8df"/><circle cx={(x-.5)*w} cy={(y-.5)*h} r={Math.min(3,w*.025)} fill="#336584"/></g>)}
   {def.illustration==='mcu'?<>
     <rect x={-w*.31} y={-h*.35} width={w*.62} height={h*.17} rx="4" fill="#1b3549" stroke="#7396aa" strokeWidth="2"/>
     <rect x={-w*.26} y={-h*.33} width={w*.52} height={h*.12} rx="2" fill="#a0aeb1"/>
     <rect x={-w*.29} y={-h*.08} width={w*.58} height={h*.37} rx="6" fill="#112a3d" stroke="#4d99a9" strokeWidth="2"/>
     {Array.from({length:7},(_,i)=><g key={i}><path d={`M ${-w*.30} ${-h*.05+i*h*.046} h -${w*.065} M ${w*.30} ${-h*.05+i*h*.046} h ${w*.065}`} stroke="#bdc8c3" strokeWidth="2"/></g>)}
     <text y={h*.06} textAnchor="middle" fill="#c6e9f3" fontSize={Math.min(15,w*.10)} fontWeight="700">ESP32</text>
     <text y={h*.38} textAnchor="middle" fill="#e6f6ff" fontSize={Math.min(15,w*.095)} fontWeight="700">senseBox</text>
   </>:def.illustration==='display'?<>
     <rect x={-w*.39} y={-h*.36} width={w*.78} height={h*.72} rx="4" fill="#111e2b" stroke="#98bed2" strokeWidth="2"/>
     <rect x={-w*.35} y={-h*.31} width={w*.70} height={h*.61} fill="#0b354e"/>
     <path d={`M ${-w*.23} ${h*.04} q ${w*.10} ${-h*.30} ${w*.21} 0 t ${w*.22} 0`} fill="none" stroke="#72d3f4" strokeWidth="2.2"/>
     <text y={h*.20} textAnchor="middle" fill="#c1eaff" fontSize={Math.min(12,w*.085)}>OLED 128×64</text>
   </>:<>
     <rect x={-w*.20} y={-h*.19} width={w*.40} height={h*.38} rx="5" fill="#152f43" stroke="#9ed2dc" strokeWidth="2"/>
     <circle cx="0" cy="0" r={Math.min(w,h)*.09} fill="#a4bac5"/>
     {Array.from({length:4},(_,i)=><path key={i} d={`M ${-w*.20+i*w*.135} ${-h*.20} v ${-h*.10} M ${-w*.20+i*w*.135} ${h*.20} v ${h*.10}`} stroke="#b3cad0" strokeWidth="2"/>)}
   </>}
   {def.connectors.map(c=><g key={c.id} transform={`translate(${(c.x-.5)*w} ${(c.y-.5)*h})`}><rect x="-8" y="-11" width="16" height="22" rx="2" fill="#e6eff2" stroke="#8ba5ae" strokeWidth="1.5"/><rect x="-4" y="-7" width="8" height="14" rx="1" fill="#425f6f"/></g>)}
 </g>
}
function LabelSizeControl({size,onChange}:{size:number;onChange:(size:number)=>void}){
 const [draft,setDraft]=useState(String(size))
 useEffect(()=>setDraft(String(size)),[size])
 const finish=()=>{
  const number=Number(draft)
  const next=draft.trim()&&Number.isFinite(number)?Math.min(48,Math.max(8,Math.round(number))):size
  setDraft(String(next))
  if(next!==size)onChange(next)
 }
 return <div className="label-size-control">
  <label className="field-label">Label size (px)<input type="number" min="8" max="48" step="1" value={draft} onChange={e=>{
   const value=e.target.value,number=e.target.valueAsNumber
   setDraft(value)
   if(Number.isFinite(number)&&number>=8&&number<=48&&number!==size)onChange(number)
  }} onBlur={finish} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></label>
  <input aria-label="Adjust label size" type="range" min="8" max="48" step="1" value={size} onChange={e=>{const next=Number(e.target.value);setDraft(String(next));onChange(next)}}/>
 </div>
}
function BoardLabel({label,y,rotation,fontSize}:{label:string;y:number;rotation:number;fontSize:number}){
 const textRef=useRef<SVGTextElement>(null)
 const [width,setWidth]=useState(Math.max(20,label.length*fontSize*.62))
 useLayoutEffect(()=>{
  let active=true
  const measure=()=>{if(active&&textRef.current)setWidth(textRef.current.getComputedTextLength())}
  measure()
  void document.fonts.load(`700 ${fontSize}px BrixSlab`).then(measure)
  return()=>{active=false}
 },[label,fontSize])
 return <g className="board-label" transform={`translate(0 ${y}) rotate(${-rotation})`}>
  <rect x={-width/2-9} y={-(fontSize+12)/2} width={width+18} height={fontSize+12} rx="5" fill="#ffffff" stroke="#d5dfe6" strokeWidth="1"/>
  <text ref={textRef} y="1" dominantBaseline="middle" textAnchor="middle" fontFamily="BrixSlab, Georgia, serif" fontSize={fontSize} fontWeight="700" fill="#29352b" className="board-caption">{label}</text>
 </g>
}
function ComponentShape({p,def,selected,onPointerDown}:{p:Placed;def:ComponentDef;selected:boolean;onPointerDown:(e:ReactPointerEvent<SVGGElement>)=>void}){
 const {w,h}=sizeOf(def)
 return <g transform={`translate(${p.x} ${p.y}) rotate(${p.rotation})`} onPointerDown={onPointerDown} className="placed" data-component-id={p.id}>
  {selected&&<rect className="editor-only" x={-w/2-9} y={-h/2-9} width={w+18} height={h+18} rx="10" fill="none" stroke="#00b4e4" strokeDasharray="7 5" strokeWidth="2" pointerEvents="none"/>}
  <BoardArtwork def={componentFace(def,visibleSide(p,def))}/>
  <BoardLabel label={p.label??def.name} y={h/2+12+labelSizeOf(p)/2} rotation={p.rotation} fontSize={labelSizeOf(p)}/>
 </g>
}
function App(){
 const [library,setLibrary]=useState(()=>readDrawingLibrary(localStorage,loadProject()))
 const libraryRef=useRef(library)
 const [diagram,setDiagram]=useState<Diagram>(()=>library.drawings.find(d=>d.id===library.activeId)!.diagram)
 const [showDrawings,setShowDrawings]=useState(false)
 const [saved,setSaved]=useState(true)
 const [customDefs,setCustomDefs]=useState<ComponentDef[]>(loadCatalog)
 const [selection,setSelection]=useState<Selection>(null)
 const [pending,setPending]=useState<Endpoint|null>(null)
 const [view,setView]=useState<View>(initialView)
 const [search,setSearch]=useState('')
 const [category,setCategory]=useState('all')
 const [componentEditor,setComponentEditor]=useState<ComponentDef|'new'|null>(null)
 const [showGrid,setShowGrid]=useState(true)
 const [snapToGrid,setSnapToGrid]=useState(false)
 const [showPorts,setShowPorts]=useState(false)
 const [showHelp,setShowHelp]=useState(false)
 const [mobileLibrary,setMobileLibrary]=useState(false)
 const [notice,setNotice]=useState('')
 const [history,setHistory]=useState<Diagram[]>([])
 const [future,setFuture]=useState<Diagram[]>([])
 const stage=useRef<SVGSVGElement>(null)
 const componentInput=useRef<HTMLInputElement>(null)
 const loadInput=useRef<HTMLInputElement>(null)
 const drag=useRef<Drag|null>(null)
 const diagramRef=useRef(diagram); diagramRef.current=diagram
 const viewRef=useRef(view);viewRef.current=view
 const canvasSize=useRef({width:0,height:0})
 const resizeCanvas=useCallback(()=>{
   const rect=stage.current?.getBoundingClientRect()
   if(!rect?.width||!rect.height)return
   const {width,height}=rect,previous=canvasSize.current
   if(width===previous.width&&height===previous.height)return
   const oldWidth=previous.width
   canvasSize.current={width,height}
   setView(v=>{
    // Preserve world units per pixel when panels open or the viewport changes.
    const w=oldWidth?v.w*width/oldWidth:v.w,h=w*height/width
    return {...v,w,h}
   })
 },[])
 // Establish the canvas aspect ratio before the first paint.
 useLayoutEffect(()=>{resizeCanvas()},[resizeCanvas])
 useLayoutEffect(()=>{
  const svg=stage.current
  if(!svg)return
  const observer=new ResizeObserver(resizeCanvas)
  observer.observe(svg)
  return ()=>observer.disconnect()
 },[resizeCanvas])
 const resetView=()=>{
  const rect=stage.current?.getBoundingClientRect()
  setView({...initialView,h:rect?.width?initialView.w*rect.height/rect.width:initialView.h})
 }
 const defs=useMemo(()=>[...builtins.filter(d=>!customDefs.some(c=>c.id===d.id)),...customDefs],[customDefs])
 const defsMap=useMemo(()=>new Map(defs.map(d=>[d.id,d])),[defs])
 const visibleComponents=useMemo(()=>mountedComponents(diagram,defsMap),[diagram,defsMap])
 const placedMap=useMemo(()=>new Map(visibleComponents.map(p=>[p.id,p])),[visibleComponents])
 const mounts=diagram.cables.flatMap(c=>{const m=xbeeMount(c,diagram);return m?[{...m,cableId:c.id}]:[]})
 const selectedComponent=selection?.kind==='component'?placedMap.get(selection.id):undefined
 const selectedMount=mounts.find(m=>m.moduleId===selectedComponent?.id)
 const selectedDef=selectedComponent?defsMap.get(selectedComponent.defId):undefined
 const selectedAnnotation=selection?.kind==='annotation'?diagram.annotations?.find(a=>a.id===selection.id):undefined
 const selectedCable=selection?.kind==='cable'?diagram.cables.find(c=>c.id===selection.id):undefined
 const flash=useCallback((s:string)=>{setNotice(s);setTimeout(()=>setNotice(''),3000)},[])
 const persistLibrary=useCallback((next:LibraryState)=>{
  try{localStorage.setItem(drawingLibraryKey,JSON.stringify(next));libraryRef.current=next;setLibrary(next);setSaved(true);return true}
  catch{setSaved(false);flash('Could not save drawings on this device. Export JSON to keep your changes.');return false}
 },[flash])
 useEffect(()=>{persistLibrary(updateActiveDrawing(libraryRef.current,diagram))},[diagram,persistLibrary])
 const switchDrawing=(next:LibraryState)=>{
  if(!persistLibrary(next))return
  const target=next.drawings.find(d=>d.id===next.activeId)!
  setDiagram(target.diagram);diagramRef.current=target.diagram
  setHistory([]);setFuture([]);setSelection(null);setPending(null);drag.current=null;resetView();setShowDrawings(false)
 }
 const createDrawing=(drawing:Diagram)=>{
  const current=updateActiveDrawing(libraryRef.current,diagramRef.current),id=uid()
  switchDrawing({...current,activeId:id,drawings:[...current.drawings,{id,diagram:drawing,updatedAt:new Date().toISOString()}]})
 }
 const openDrawing=(id:string)=>switchDrawing({...updateActiveDrawing(libraryRef.current,diagramRef.current),activeId:id})
 const renameDrawing=(id:string,title:string)=>{
  const current=updateActiveDrawing(libraryRef.current,diagramRef.current)
  const next={...current,drawings:current.drawings.map(d=>d.id===id?{...d,diagram:{...d.diagram,title},updatedAt:new Date().toISOString()}:d)}
  if(persistLibrary(next)&&id===next.activeId)setDiagram(next.drawings.find(d=>d.id===id)!.diagram)
 }
 const deleteDrawing=(id:string)=>{
  const current=updateActiveDrawing(libraryRef.current,diagramRef.current)
  const remaining=current.drawings.filter(d=>d.id!==id)
  if(!remaining.length){const replacement={id:uid(),diagram:blankDiagram(),updatedAt:new Date().toISOString()};switchDrawing({version:1,activeId:replacement.id,drawings:[replacement]})}
  else if(id===current.activeId)switchDrawing({...current,activeId:remaining[0].id,drawings:remaining})
  else persistLibrary({...current,drawings:remaining})
 }
 useEffect(()=>{try{localStorage.setItem(catalogStorage,JSON.stringify(customDefs))}catch{flash('Image too large for browser storage. Export your data.')}},[customDefs,flash])
 const commit=useCallback((update:Diagram|((d:Diagram)=>Diagram))=>{
   setHistory(h=>[...h.slice(-39),structuredClone(diagramRef.current)]);setFuture([])
   setDiagram(current=>typeof update==='function'?update(current):update)
 },[])
 const undo=useCallback(()=>{if(!history.length)return;setFuture(f=>[diagramRef.current,...f]);setDiagram(history[history.length-1]);setHistory(h=>h.slice(0,-1));setPending(null)},[history])
 const redo=useCallback(()=>{if(!future.length)return;setHistory(h=>[...h,diagramRef.current]);setDiagram(future[0]);setFuture(f=>f.slice(1));setPending(null)},[future])
 const deleteComponent=useCallback((id:string)=>{
  commit(d=>({...d,components:mountedComponents(d,defsMap).filter(p=>p.id!==id),cables:d.cables.filter(c=>c.from.componentId!==id&&c.to.componentId!==id)}))
  setSelection(null);setPending(null)
 },[commit,defsMap])
 const deleteSelected=useCallback(()=>{
  if(!selection)return
  if(selection.kind==='component'){deleteComponent(selection.id);return}
  else if(selection.kind==='annotation')commit(d=>({...d,annotations:(d.annotations??[]).filter(a=>a.id!==selection.id)}))
  else commit(d=>({...d,cables:d.cables.filter(c=>c.id!==selection.id)}))
  setSelection(null);setPending(null)
 },[selection,commit,deleteComponent])
 useEffect(()=>{
  function key(e:KeyboardEvent){if(componentEditor||showDrawings)return;const tag=(e.target as HTMLElement).tagName;if(['INPUT','TEXTAREA','SELECT'].includes(tag))return
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)redo();else undo()}
   else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo()}
   else if(e.key==='Escape'){setPending(null);setSelection(null)}
   else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();deleteSelected()}
  }
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 },[undo,redo,deleteSelected,componentEditor,showDrawings])
 const worldPoint=(e:{clientX:number;clientY:number})=>{const r=stage.current!.getBoundingClientRect(),v=viewRef.current;return{x:v.x+(e.clientX-r.left)/r.width*v.w,y:v.y+(e.clientY-r.top)/r.height*v.h}}
 const startPan=(e:ReactPointerEvent<SVGSVGElement>)=>{if(e.button!==0 && e.button!==1)return;e.preventDefault();drag.current={kind:'pan',point:{x:e.clientX,y:e.clientY},original:viewRef.current};stage.current?.setPointerCapture(e.pointerId);setSelection(null)}
 const startMove=(e:ReactPointerEvent<SVGGElement>,p:Placed)=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();setSelection({kind:'component',id:p.id});if(mounts.some(m=>m.moduleId===p.id)){flash('Mounted in the XBee slot. Move the MCU or detach this module first.');return}drag.current={kind:'component',id:p.id,point:{x:e.clientX,y:e.clientY},original:{x:p.x,y:p.y},changed:false,before:structuredClone(diagramRef.current)};stage.current?.setPointerCapture(e.pointerId)}
 const startAnnotationMove=(e:ReactPointerEvent<SVGElement>,a:Annotation,handle?:'start'|'end')=>{
  if(e.button!==0)return;e.preventDefault();e.stopPropagation();setPending(null);setSelection({kind:'annotation',id:a.id})
  drag.current={kind:'annotation',id:a.id,point:{x:e.clientX,y:e.clientY},original:{x:a.x,y:a.y},before:structuredClone(diagramRef.current),changed:false,handle}
  stage.current?.setPointerCapture(e.pointerId)
 }
 const onMove=(e:ReactPointerEvent<SVGSVGElement>)=>{const d=drag.current;if(!d)return;if(d.kind==='pan'){const r=stage.current!.getBoundingClientRect();setView({...d.original,x:d.original.x-(e.clientX-d.point.x)*d.original.w/r.width,y:d.original.y-(e.clientY-d.point.y)*d.original.h/r.height})}else{
  const rect=stage.current!.getBoundingClientRect(),dx=(e.clientX-d.point.x)*viewRef.current.w/rect.width,dy=(e.clientY-d.point.y)*viewRef.current.h/rect.height
  if(Math.abs(dx)+Math.abs(dy)<=1&&!d.changed)return
  d.changed=true
  if(d.kind==='component')setDiagram(prev=>({...prev,components:prev.components.map(p=>p.id===d.id?{...p,x:snapValue(d.original.x+dx,snapToGrid),y:snapValue(d.original.y+dy,snapToGrid)}:p)}))
  else {const original=d.before.annotations?.find(a=>a.id===d.id);if(original)setDiagram(prev=>({...prev,annotations:(prev.annotations??[]).map(a=>a.id===d.id?moveAnnotation(original,dx,dy,snapToGrid,d.handle):a)}))}
 }}
 const endMove=()=>{const d=drag.current;if(d&&d.kind!=='pan'&&d.changed){setHistory(h=>[...h.slice(-39),d.before]);setFuture([])}drag.current=null}
 const cancelMove=()=>{const d=drag.current;if(d&&d.kind!=='pan')setDiagram(d.before);drag.current=null}
 const addAnnotation=(kind:Annotation['kind'])=>{
  const x=snapValue(view.x+view.w*.45,snapToGrid),y=snapValue(view.y+view.h*.35,snapToGrid)
  const a:Annotation=kind==='text'?{id:uid(),kind,x,y,color:'#29352b',text:'Your text',fontSize:20,background:true}:{id:uid(),kind,x,y,x2:snapValue(x+132,snapToGrid),y2:y,color:'#62a044',strokeWidth:3}
  commit(d=>({...d,annotations:[...(d.annotations??[]),a]}));setSelection({kind:'annotation',id:a.id});setPending(null)
 }
 const modifyAnnotation=(update:(a:Annotation)=>Annotation)=>{if(!selectedAnnotation)return;commit(d=>({...d,annotations:(d.annotations??[]).map(a=>a.id===selectedAnnotation.id?update(a):a)}))}
 const wheel=(e:ReactWheelEvent<SVGSVGElement>)=>{e.preventDefault();const p=worldPoint(e),v=viewRef.current;const factor=Math.exp(Math.sign(e.deltaY)*.12),nw=Math.min(4000,Math.max(250,v.w*factor)),nh=nw*stage.current!.clientHeight/stage.current!.clientWidth;const sx=(p.x-v.x)/v.w,sy=(p.y-v.y)/v.h;setView({x:p.x-sx*nw,y:p.y-sy*nh,w:nw,h:nh})}
 const centerView=()=>{
  const svg=stage.current,root=svg?.getCTM()
  if(!svg||!root)return
  const points:DOMPoint[]=[]
  svg.querySelectorAll<SVGGElement>('.placed, .cable, .canvas-annotation').forEach(element=>{
   const matrix=element.getCTM()
   if(!matrix)return
   const transform=root.inverse().multiply(matrix),box=element.getBBox()
   for(const [x,y] of [[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]])points.push(new DOMPoint(x,y).matrixTransform(transform))
  })
  if(!points.length){resetView();return}
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
  const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2
  setView(v=>({...v,x:x-v.w/2,y:y-v.h/2}))
 }
 const zoom=(factor:number)=>setView(v=>{const w=Math.min(4000,Math.max(250,v.w*factor)),h=v.h*w/v.w;return{x:v.x+(v.w-w)/2,y:v.y+(v.h-h)/2,w,h}})
 const add=(defId:string,at?:{x:number;y:number})=>{const p={id:uid(),defId,x:at?.x??view.x+view.w*.5+(Math.random()-.5)*75,y:at?.y??view.y+view.h*.5+(Math.random()-.5)*75,rotation:0};p.x=snapValue(p.x,snapToGrid);p.y=snapValue(p.y,snapToGrid);commit(d=>{const host=defId==='ble-bee'?d.components.filter(h=>h.defId==='sensebox-mcu-s2'&&!portOccupied(d.cables,{componentId:h.id,connectorId:'xbee'})).sort((a,b)=>Number(b.id===selectedComponent?.id)-Number(a.id===selectedComponent?.id))[0]:undefined;return {...d,components:[...d.components,p],cables:host?[...d.cables,{id:uid(),from:{componentId:host.id,connectorId:'xbee'},to:{componentId:p.id,connectorId:'xbee'}}]:d.cables}});setSelection({kind:'component',id:p.id});setMobileLibrary(false)}
 const drop=(e:DragEvent<SVGSVGElement>)=>{e.preventDefault();const id=e.dataTransfer.getData('application/sensebox-component')||e.dataTransfer.getData('text/plain');if(defsMap.has(id))add(id,worldPoint(e))}
 const connect=(e:ReactPointerEvent<SVGCircleElement>,p:Placed,c:Connector)=>{
  e.stopPropagation();e.preventDefault();const endpoint={componentId:p.id,connectorId:c.id}
  if(!pending){if(portOccupied(diagram.cables,endpoint)){flash('This port already has a cable. Remove it or choose a free port.');return}setPending(endpoint);flash('Select a compatible connector to finish the cable.');return}
  if(pending.componentId===endpoint.componentId&&pending.connectorId===endpoint.connectorId){setPending(null);return}
  if(pending.componentId===endpoint.componentId){flash('Connect two different components.');return}
  const source=placedMap.get(pending.componentId),sourceDef=source?defsMap.get(source.defId):undefined,sourceConn=sourceDef?.connectors.find(x=>x.id===pending.connectorId)
  if(!sourceConn||!compatible(sourceConn,c)){flash(`Incompatible connectors: ${sourceConn?.kind??'unknown'} ↔ ${c.kind}`);return}
  if(c.kind==='xbee'&&!xbeeMount({id:'candidate',from:pending,to:endpoint},diagram)){flash('Connect a BLE-Bee module to an MCU-S2 XBee slot.');return}
  const error=connectionError(diagram.cables,pending,endpoint)
  if(error){flash(error);return}
  const wire={id:uid(),from:pending,to:endpoint};commit(d=>({...d,cables:[...d.cables,wire]}));setPending(null);setSelection({kind:'cable',id:wire.id})
 }
 const pointOf=(endpoint:Endpoint)=>{const p=placedMap.get(endpoint.componentId),def=p?defsMap.get(p.defId):undefined,c=def?.connectors.find(q=>q.id===endpoint.connectorId);return p&&def&&c?{point:connectorPosition(p,def,c),dir:connectorDirection(p,c),connector:c}:null}
 const modifySelected=(patch:Partial<Placed>)=>{if(!selectedComponent)return;if(selectedMount&&('x' in patch||'y' in patch||'rotation' in patch)){flash('Detach the module to change its position or rotation.');return}if(patch.x!==undefined)patch.x=snapValue(patch.x,snapToGrid);if(patch.y!==undefined)patch.y=snapValue(patch.y,snapToGrid);commit(d=>({...d,components:d.components.map(p=>p.id===selectedComponent.id?{...p,...patch}:p)}))}
 const saveComponent=(def:ComponentDef)=>{
  const existing=customDefs.some(d=>d.id===def.id)
  const next=existing?customDefs.map(d=>d.id===def.id?def:d):[...customDefs,def]
  try{localStorage.setItem(catalogStorage,JSON.stringify(next))}catch{return false}
  setCustomDefs(next)
  if(existing){
   const affected=new Set(diagram.components.filter(p=>p.defId===def.id).map(p=>p.id))
   const removed=diagram.cables.filter(c=>[c.from,c.to].some(e=>affected.has(e.componentId)&&!def.connectors.some(p=>p.id===e.connectorId)))
   if(removed.length)commit(d=>({...d,cables:d.cables.filter(c=>!removed.some(r=>r.id===c.id))}))
  }else{setSearch(def.name);add(def.id)}
  setComponentEditor(null);flash(existing?'Component updated.':'Component created.');return true
 }
 const importComponent=async(e:ChangeEvent<HTMLInputElement>)=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return
  try{
   if(file.size>15_000_000)throw new Error('Component file is too large (maximum 15 MB).')
   const def=await importComponentFile(file)
   for(const face of [def,def.back])if(face?.image?.startsWith('components/'))face.image=import.meta.env.BASE_URL+face.image
   if(defsMap.has(def.id)){def.id=`custom-${uid()}`;def.name+=' (imported)'}
   setComponentEditor({...def,custom:true})
  }catch(error){flash((error as Error).message)}
 }
 const exportComponent=async(def:ComponentDef)=>{try{await downloadComponent(def)}catch(error){flash((error as Error).message)}}
 const exportDiagram=()=>saveBlob(new Blob([JSON.stringify({diagram,customComponents:customDefs},null,2)],{type:'application/json'}),`${safeFile(diagram.title)}.json`)
 const importDiagram=(e:ChangeEvent<HTMLInputElement>)=>{const f=e.target.files?.[0];if(!f)return;f.text().then(t=>{try{const parsed=JSON.parse(t),d:Diagram=parsed.diagram??parsed;if(d.version!==1||!Array.isArray(d.components)||!Array.isArray(d.cables)||!validAnnotations(d.annotations))throw Error();const topologyError=cableTopologyError(d.cables);if(topologyError){flash(`Cannot import: ${topologyError}`);return}const incoming=parsed.customComponents;if(Array.isArray(incoming))setCustomDefs(prev=>[...prev.filter(x=>!incoming.some((y:ComponentDef)=>y.id===x.id)),...incoming.filter((x:ComponentDef)=>x.custom)]);createDrawing(d);setSelection(null);setPending(null)}catch{flash('Invalid diagram JSON.')}});e.target.value=''}
 async function renderedSvg(){
  const source=stage.current;if(!source)return null
  const clone=source.cloneNode(true) as SVGSVGElement
  clone.querySelectorAll('.editor-only').forEach(el=>el.remove())
  const margin=55,boxes=visibleComponents.map(p=>{const d=defsMap.get(p.defId);if(!d)return null;const {w,h}=sizeOf(d);const rotated=p.rotation%180!==0;return{x1:p.x-(rotated?h:w)/2-20,y1:p.y-(rotated?w:h)/2-35,x2:p.x+(rotated?h:w)/2+20,y2:p.y+(rotated?w:h)/2+45}}).filter((x):x is NonNullable<typeof x>=>!!x)
  source.querySelectorAll<SVGGElement>('.board-label, .canvas-annotation').forEach(label=>{
    const matrix=label.getCTM(),root=source.getCTM();if(!matrix||!root)return
    const transform=root.inverse().multiply(matrix),b=label.getBBox()
    const points=[[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(transform))
    boxes.push({x1:Math.min(...points.map(p=>p.x)),y1:Math.min(...points.map(p=>p.y)),x2:Math.max(...points.map(p=>p.x)),y2:Math.max(...points.map(p=>p.y))})
  })
  const x1=boxes.length?Math.min(...boxes.map(b=>b.x1))-margin:0,y1=boxes.length?Math.min(...boxes.map(b=>b.y1))-margin:0
  const x2=boxes.length?Math.max(...boxes.map(b=>b.x2))+margin:1200,y2=boxes.length?Math.max(...boxes.map(b=>b.y2))+margin:760
  clone.setAttribute('viewBox',`${x1} ${y1} ${x2-x1} ${y2-y1}`);clone.setAttribute('width',String(Math.ceil(x2-x1)));clone.setAttribute('height',String(Math.ceil(y2-y1)))
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.style.backgroundColor='#ffffff';clone.querySelectorAll('.board-caption').forEach(el=>el.setAttribute('fill','#29352b'))
  const bg=document.createElementNS('http://www.w3.org/2000/svg','rect');bg.setAttribute('x',String(x1));bg.setAttribute('y',String(y1));bg.setAttribute('width',String(x2-x1));bg.setAttribute('height',String(y2-y1));bg.setAttribute('fill','white');clone.insertBefore(bg,clone.firstChild)
  await Promise.all([embedImages(clone),embedLabelFont(clone)])
  return new XMLSerializer().serializeToString(clone)
 }
 const exportSvg=async()=>{try{const xml=await renderedSvg();if(xml)saveBlob(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}),`${safeFile(diagram.title)}.svg`)}catch{flash('Export failed: a component image could not be loaded.')}}
 const exportPng=async()=>{let xml;try{xml=await renderedSvg()}catch{flash('Export failed: a component image could not be loaded.');return};if(!xml)return;const img=new Image();const url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}));img.onload=()=>{const canvas=document.createElement('canvas'),factor=Math.min(3,3000/Math.max(img.width,img.height));canvas.width=Math.round(img.width*factor);canvas.height=Math.round(img.height*factor);const ctx=canvas.getContext('2d');ctx?.drawImage(img,0,0,canvas.width,canvas.height);canvas.toBlob(b=>{if(b)saveBlob(b,`${safeFile(diagram.title)}.png`);else flash('PNG conversion failed. Try SVG export.')},'image/png');URL.revokeObjectURL(url)};img.onerror=()=>{URL.revokeObjectURL(url);flash('PNG conversion failed. Try SVG export.')};img.src=url}
 const visibleDefs=defs.filter(d=>(category==='all'||d.category===category)&&`${d.name} ${d.id}`.toLowerCase().includes(search.toLowerCase()))
 const connectedPorts=useMemo(()=>new Set(diagram.cables.flatMap(c=>[`${c.from.componentId}/${c.from.connectorId}`,`${c.to.componentId}/${c.to.connectorId}`])),[diagram.cables])
 return <div className="app-shell">
  <header className="topbar"><div className="brand"><img src={`${import.meta.env.BASE_URL}brand/sensebox-logo.svg`} alt="senseBox"/><span className="brand-product">:wiring</span></div><div className="topbar-divider"/>
   <button className="quiet-button drawings-button" aria-label="My drawings" title="My drawings" onClick={()=>setShowDrawings(true)}><Layers3 size={17}/><span>My drawings</span></button>
   <input className="project-name" aria-label="Diagram title" value={diagram.title} onChange={e=>setDiagram(d=>({...d,title:e.target.value}))}/><span className="saved-indicator"><span className="saved-dot"/> {saved?'Saved on this device':'Unsaved changes'}</span>
   <div className="top-actions"><button className="icon-button mobile-menu" title="Show component library" onClick={()=>setMobileLibrary(x=>!x)}><Menu size={19}/></button><button className="icon-button" title="Undo" disabled={!history.length} onClick={undo}><Undo2 size={18}/></button><button className="icon-button" title="Redo" disabled={!future.length} onClick={redo}><Redo2 size={18}/></button><div className="topbar-divider"/><button className="quiet-button" onClick={()=>loadInput.current?.click()}><Upload size={16}/> <span>Open</span></button><input type="file" ref={loadInput} hidden accept="application/json,.json" onChange={importDiagram}/>
   <details className="export-menu"><summary className="primary-button"><Download size={17}/> Export <ChevronDown size={15}/></summary><div className="export-dropdown"><button onClick={exportPng}><ImagePlus size={16}/> PNG image</button><button onClick={exportSvg}><Code2 size={16}/> SVG vector</button><button onClick={exportDiagram}><FileJson size={16}/> Editable project JSON</button></div></details></div>
  </header>
  <div className="workarea">
   <aside className={`library-panel ${mobileLibrary?'mobile-open':''}`}><div className="sidebar-heading"><div><h2>Components</h2></div><button className="icon-button mobile-menu" title="Close library" aria-label="Close library" onClick={()=>setMobileLibrary(false)}><X size={18}/></button></div>
    <div className="tab-switch"><button className="active"><Layers3 size={15}/> Library</button><button onClick={()=>setComponentEditor('new')}><Plus size={15}/> Add your own</button></div>
    <div className="component-import"><button className="quiet-button wide" onClick={()=>componentInput.current?.click()}><Upload size={15}/> Import component</button><input ref={componentInput} type="file" accept=".zip,.json,application/zip,application/json" hidden onChange={importComponent}/></div>
    <><label className="search-field"><Search size={17}/><input placeholder="Search components..." value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<button aria-label="Clear search" onClick={()=>setSearch('')}><X size={14}/></button>}</label>
      <label className="category-filter"><span>Show</span><select aria-label="Component category" value={category} onChange={e=>setCategory(e.target.value)}>{[{id:'all',name:'All components'},{id:'controllers',name:'Controllers'},{id:'sensors',name:'Sensors'},{id:'displays',name:'Displays'},{id:'other',name:'Other'}].map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <div className="component-list">{visibleDefs.map(d=><button className="library-card" key={d.id} onClick={()=>add(d.id)} draggable onDragStart={e=>{e.dataTransfer.setData('application/sensebox-component',d.id);e.dataTransfer.effectAllowed='copy'}} title="Click to add or drag onto the canvas"><div className="thumb"><svg viewBox="-65 -67 130 134"><g transform={`scale(${Math.min(110/(d.width*scale),102/(d.height*scale),1.1)})`}><BoardArtwork def={d}/></g></svg></div><div className="lib-meta"><strong>{d.name}</strong><span className="library-dimensions">{d.width} × {d.height} mm</span><small>{d.connectors.length} {d.connectors.length===1?'connector':'connectors'}{d.custom?' · Custom':''}</small></div><Plus size={18} className="add-icon"/></button>)}{!visibleDefs.length&&<p className="empty-small">No components found.</p>}</div>
      <div className="sidebar-bottom"><PlugZap size={16}/><span>Click to add or drag onto canvas</span></div>
    </>

   </aside>
   <main className="canvas-section"><div className="canvas-toolbar"><div className="tool-status"><span className="tool-icon"><MousePointer2 size={17}/></span><strong>Canvas</strong><span className="separator">/</span><span>{diagram.components.length} components</span><span className="dotsep">·</span><span>{diagram.cables.length} cables</span></div><div className="canvas-tools"><button className="tool-toggle" onClick={()=>addAnnotation('text')} title="Add text"><Type size={17}/><span>Text</span></button><button className="tool-toggle" onClick={()=>addAnnotation('arrow')} title="Add arrow"><ArrowUpRight size={17}/><span>Arrow</span></button><button className={snapToGrid?'tool-toggle active':'tool-toggle'} aria-pressed={snapToGrid} onClick={()=>setSnapToGrid(s=>!s)} title="Align to grid"><Magnet size={17}/><span>Snap</span></button><button className={showPorts?'tool-toggle active':'tool-toggle'} aria-pressed={showPorts} onClick={()=>setShowPorts(p=>!p)} title="Show or hide port colors"><PlugZap size={17}/><span>Ports</span></button><button className={showGrid?'tool-toggle active':'tool-toggle'} onClick={()=>setShowGrid(g=>!g)} title="Toggle grid"><Grid3X3 size={17}/> <span>Grid</span></button><button className="icon-button" onClick={()=>setShowHelp(true)} title="Help"><CircleHelp size={18}/></button></div></div>
    <div className="canvas-container">
     <svg className="canvas-svg" tabIndex={-1} aria-label="Wiring canvas" ref={stage} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="none" onWheel={wheel} onPointerDown={startPan} onPointerMove={onMove} onPointerUp={endMove} onPointerCancel={cancelMove} onDragOver={e=>e.preventDefault()} onDrop={drop}>
      <defs><pattern id="dot-grid" width={gridSize} height={gridSize} patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="1.2" fill="#c3cec0" opacity=".65"/></pattern><filter id="cable-shadow" x="-20%" y="-40%" width="140%" height="180%"><feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity=".16"/></filter></defs>
      <rect className="editor-only" x={view.x} y={view.y} width={view.w} height={view.h} fill={showGrid?'url(#dot-grid)':'#f7f9f4'}/>
      {visibleComponents.map(p=>{const d=defsMap.get(p.defId);if(!d)return null;return <ComponentShape key={p.id} p={p} def={d} selected={selection?.kind==='component'&&selection.id===p.id} onPointerDown={e=>startMove(e,p)}/>})}
      {diagram.cables.map(c=>{if(xbeeMount(c,diagram))return null;const a=pointOf(c.from),b=pointOf(c.to);if(!a||!b)return null;const colors=cableWireColors(c.wires,a.connector.kind==='power'||b.connector.kind==='power'),geometry=cableGeometry(a.point,b.point,a.dir,b.dir,c.straight,colors),selected=selection?.kind==='cable'&&selection.id===c.id;return <g key={c.id} className="cable" onPointerDown={e=>{e.preventDefault();e.stopPropagation();setSelection({kind:'cable',id:c.id});setPending(null)}}>
       <path d={geometry.center} stroke="transparent" strokeWidth={Math.max(24,colors.length*3.2+8)} fill="none" cursor="pointer"/>
       {selected&&<path className="editor-only" d={geometry.center} stroke="#00b4e4" strokeWidth={colors.length*3.2+5} opacity=".3" fill="none" strokeLinecap="round" pointerEvents="none"/>}
       <g filter="url(#cable-shadow)" pointerEvents="none">
        {geometry.wires.map((w,i)=><path key={i} data-wire-color={w.color} d={w.path} stroke={w.color} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}
       </g>
      </g>})}
      {(diagram.annotations??[]).map(a=><AnnotationShape key={a.id} annotation={a} selected={selection?.kind==='annotation'&&selection.id===a.id} onMove={(e,handle)=>startAnnotationMove(e,a,handle)}/>)}
      <g className="editor-only" data-layer="port-targets">
       {visibleComponents.flatMap(p=>{const d=defsMap.get(p.defId);if(!d)return [];return d.connectors.filter(c=>(c.side??'front')===visibleSide(p,d)&&!(c.kind==='xbee'&&portOccupied(diagram.cables,{componentId:p.id,connectorId:c.id}))).map(c=>{const point=connectorPosition(p,d,c),occupied=portOccupied(diagram.cables,{componentId:p.id,connectorId:c.id});return <g key={`${p.id}/${c.id}`}>
        {(showPorts||pending!==null)&&<circle cx={point.x} cy={point.y} r="6" fill={kindColor(c.kind)} stroke="white" strokeWidth="2.2" pointerEvents="none"/>}
        <circle className={`port-target${occupied?' occupied':''}`} cx={point.x} cy={point.y} r="12" fill="transparent" stroke="transparent" strokeWidth="2" onPointerDown={e=>connect(e,p,c)}><title>{`${d.name} · ${c.label}${c.kind==='gpio'?' · Digital / Analog':''}${occupied?' · Already wired':''}`}</title></circle>
       </g>})})}
      </g>
      {pending&&(()=>{const p=pointOf(pending);return p?<circle className="editor-only" cx={p.point.x} cy={p.point.y} r="15" stroke="#1cb3e8" fill="none" strokeWidth="2.5" strokeDasharray="5 4" pointerEvents="none"/>:null})()}
      {!diagram.components.length&&!diagram.annotations?.length&&<g className="editor-only" transform={`translate(${view.x+view.w/2},${view.y+view.h/2})`}><circle r="55" fill="#e8f2f8"/><g transform="translate(-22 -22)"><path d="M5 5h39v39H5z M17 0v5 M34 0v5 M17 44v5 M34 44v5 M0 17h5 M0 34h5 M44 17h5 M44 34h5" fill="none" stroke="#6caacb" strokeWidth="4" strokeLinecap="round"/></g><text y="100" textAnchor="middle" fontSize="21" fontWeight="700" fill="#43627b">Your canvas is ready</text><text y="128" textAnchor="middle" fontSize="15" fill="#8095a6">Add a component from the left panel to begin</text></g>}
     </svg>
     {pending&&<div className="connection-toast"><Waypoints size={17}/><span>Click a compatible connector to connect</span><button onClick={()=>setPending(null)}><X size={15}/></button></div>}
     <div className="canvas-controls">
     <details className="canvas-legend"><summary>Color legend</summary><div className="legend-content"><strong>Port types</strong><div className="legend-grid">{kinds.map(k=><span key={k.value}><i style={{background:k.color}}/>{k.label}</span>)}</div><strong>Default Qwiic wires</strong><div className="legend-wires">{wireColors.map((color,i)=><span key={color}><i style={{background:color}}/>{['Black','Red','Green','Yellow'][i]}</span>)}</div><label><input type="checkbox" checked={showPorts} onChange={e=>setShowPorts(e.target.checked)}/> Show port colors on boards</label></div></details>
     <div className="zoom-tools"><button title="Zoom out" onClick={()=>zoom(1.2)}><ZoomOut size={18}/></button><span>{Math.round(1200/view.w*100)}%</span><button title="Zoom in" onClick={()=>zoom(1/1.2)}><ZoomIn size={18}/></button><div className="zoom-separator"/><button title="Center view" aria-label="Center view" onClick={centerView}><LocateFixed size={18}/></button><button title="Reset view" onClick={resetView}><Move size={17}/></button></div>
     </div>
    </div>
    <div className="statusbar"><span><span className="statusbullet"/> Ready</span><span>Click ports to wire · Toggle Ports to show colors · Scroll to zoom</span><span>All dimensions in mm</span></div>
   </main>
   <aside className="inspector-panel" aria-label="Drawing sidebar"><div className="inspector-header"><div><h2>{selection?'Properties':'Canvas overview'}</h2></div>{selection&&<button className="icon-button" title="Back to canvas overview" aria-label="Back to canvas overview" onClick={()=>setSelection(null)}><X size={18}/></button>}</div>
    {selectedAnnotation?<div className="inspector-body"><h3>{selectedAnnotation.kind==='text'?'Text':'Arrow'}</h3><p className="hint">{selectedAnnotation.kind==='text'?'Drag the text to position it.':'Drag the arrow to move it, or drag its end handles to point it.'}</p>
     {selectedAnnotation.kind==='text'?<><label className="field-label">Text<textarea autoFocus value={selectedAnnotation.text} rows={4} onChange={e=>modifyAnnotation(a=>a.kind==='text'?{...a,text:e.target.value}:a)}/></label><LabelSizeControl key={selectedAnnotation.id} size={selectedAnnotation.fontSize} onChange={fontSize=>modifyAnnotation(a=>a.kind==='text'?{...a,fontSize}:a)}/><label className="annotation-option"><input type="checkbox" checked={selectedAnnotation.background} onChange={e=>modifyAnnotation(a=>a.kind==='text'?{...a,background:e.target.checked}:a)}/> White text background</label></>:<label className="field-label">Line width<input type="range" min="1" max="10" value={selectedAnnotation.strokeWidth} onChange={e=>modifyAnnotation(a=>a.kind==='arrow'?{...a,strokeWidth:Number(e.target.value)}:a)}/></label>}
     <label className="field-label">Color<input type="color" value={selectedAnnotation.color} onChange={e=>modifyAnnotation(a=>({...a,color:e.target.value}))}/></label>
     <button className="danger-button wide" onClick={deleteSelected}><Trash2 size={16}/> Remove {selectedAnnotation.kind}</button>
    </div>:selectedComponent&&selectedDef?<div className="inspector-body"><div className="selected-title"><span className="type-tag">{selectedDef.category.toUpperCase()}</span><h3>{selectedDef.name}</h3><details className="component-about"><summary>About this component</summary><p>{selectedDef.description??'Electronic component'}</p></details></div><div className="inspector-sep"/>
     {selectedDef.id==='ble-bee'&&<><button className="outline-button wide" onClick={()=>{
       if(selectedMount){commit(d=>({...d,components:mountedComponents(d,defsMap).map(p=>p.id===selectedComponent.id?{...p,x:p.x+sizeOf(selectedDef).w+25}:p),cables:d.cables.filter(c=>c.id!==selectedMount.cableId)}));return}
       const host=diagram.components.find(p=>p.defId==='sensebox-mcu-s2'&&!portOccupied(diagram.cables,{componentId:p.id,connectorId:'xbee'}));
       if(!host){flash('Add an MCU-S2 with a free XBee slot first.');return}
       const from={componentId:host.id,connectorId:'xbee'},to={componentId:selectedComponent.id,connectorId:'xbee'};
       const error=connectionError(diagram.cables,from,to);if(error){flash(error);return}
       commit(d=>({...d,cables:[...d.cables,{id:uid(),from,to}]}))
     }}><PlugZap size={16}/>{selectedMount?'Detach from XBee slot':'Mount in MCU-S2 XBee slot'}</button><p className="hint">{selectedMount?'Mounted: moves and rotates with its MCU.':'Connect XBee ports to choose a specific MCU.'}</p></>}
     <label className="field-label">Display label<input value={selectedComponent.label??selectedDef.name} onChange={e=>modifySelected({label:e.target.value})}/></label><LabelSizeControl key={selectedComponent.id} size={labelSizeOf(selectedComponent)} onChange={labelSize=>modifySelected({labelSize})}/><details className="property-details"><summary>Position &amp; dimensions</summary><div className="prop-grid"><label className="field-label">X position<input type="number" step="1" value={Math.round(selectedComponent.x)} onChange={e=>modifySelected({x:Number(e.target.value)})}/></label><label className="field-label">Y position<input type="number" step="1" value={Math.round(selectedComponent.y)} onChange={e=>modifySelected({y:Number(e.target.value)})}/></label></div><div className="prop-grid"><label className="field-label">Width <span>(mm)</span><input value={selectedDef.width} readOnly/></label><label className="field-label">Height <span>(mm)</span><input value={selectedDef.height} readOnly/></label></div></details><button className="outline-button wide" onClick={()=>modifySelected({rotation:(selectedComponent.rotation+90)%360})}><RotateCw size={16}/> Rotate 90° <span className="button-detail">{selectedComponent.rotation}°</span></button>
     {selectedDef.back?.image&&<><div className="inspector-sep"/><label className="field-label">Board view<select aria-label="Board view" value={visibleSide(selectedComponent,selectedDef)} onChange={e=>{modifySelected({side:e.target.value as 'front'|'back'});setPending(null)}}><option value="front">Front</option><option value="back">Back</option></select></label><p className="hint">Only ports on the visible face can be selected. Existing cables on the opposite face stay connected at mirrored positions.</p></>}
     <div className="inspector-sep"/><div className="section-title"><span>Connectors</span><span className="count-chip">{selectedDef.connectors.length}</span></div><div className="ports-list">{selectedDef.connectors.map(c=><div className="port-row" key={c.id}><div className="port-dot" style={{background:kindColor(c.kind)}}/><div><strong>{c.label}</strong><small>{c.kind==='gpio'?'DIGITAL / ANALOG':c.kind.toUpperCase()}{c.standard?` · ${c.standard}`:''}{selectedDef.back?` · ${c.side??'front'}`:''}</small></div><span className={`port-state ${connectedPorts.has(`${selectedComponent.id}/${c.id}`)?'connected':''}`}>{connectedPorts.has(`${selectedComponent.id}/${c.id}`)?'Wired':'Open'}</span></div>)}</div>
     <button className="outline-button wide" onClick={()=>void exportComponent(selectedDef)}><Download size={15}/> Download component</button>
     {selectedDef.custom&&<button className="outline-button wide" onClick={()=>setComponentEditor(selectedDef)}><Pencil size={15}/> Edit component</button>}
     <div className="inspector-sep"/><button className="danger-button wide" onClick={deleteSelected}><Trash2 size={16}/> Remove from canvas</button>
    </div>:selectedCable?<div className="inspector-body"><div className="cable-preview"><Waypoints size={30}/></div><span className="type-tag">CABLE</span><h3>Wiring connection</h3><p className="hint">Choose the wires below. Cable paths follow components when moved or rotated. Use the opposite port of a module to continue a chain.</p><div className="inspector-sep"/>{[selectedCable.from,selectedCable.to].map((end,i)=>{const p=placedMap.get(end.componentId),d=p?defsMap.get(p.defId):undefined;return <div className="endpoint-row" key={i}><span>{i?'To':'From'}</span><strong>{d?.name??'Unknown'}</strong><small>{d?.connectors.find(c=>c.id===end.connectorId)?.label??end.connectorId}</small></div>})}<div className="inspector-sep"/><CableEditor wires={selectedCable.wires} power={[selectedCable.from,selectedCable.to].some(end=>pointOf(end)?.connector.kind==='power')} onChange={wires=>commit(d=>({...d,cables:d.cables.map(c=>c.id===selectedCable.id?{...c,wires}:c)}))}/><div className="inspector-sep"/><button className="quiet-button wide" onClick={()=>commit(d=>({...d,cables:d.cables.map(c=>c.id===selectedCable.id?{...c,straight:!c.straight}:c)}))}>{selectedCable.straight?'Make curved':'Make straight'}</button><div className="inspector-sep"/><button className="danger-button wide" onClick={deleteSelected}><Trash2 size={16}/> Delete cable</button></div>:<div className="inspector-body">
     <p className="hint">Select a component, cable or annotation to edit its properties.</p>
     <dl className="overview-counts"><div><dt>Components</dt><dd>{diagram.components.length}</dd></div><div><dt>Cables</dt><dd>{diagram.cables.length}</dd></div><div><dt>Annotations</dt><dd>{diagram.annotations?.length??0}</dd></div></dl>
     <div className="section-title">Components on canvas</div>
     {diagram.components.length?<ul className="overview-components">{diagram.components.map(p=>{const def=defsMap.get(p.defId);return <li key={p.id}><button className="overview-component-select" onClick={()=>{setSelection({kind:'component',id:p.id});setPending(null)}}><span>{p.label??def?.name??p.defId}</span><small>{def?.name??'Unknown component'}</small></button><button className="overview-component-delete" title={`Delete ${p.label??def?.name??p.defId}`} aria-label={`Delete ${p.label??def?.name??p.defId}`} onClick={()=>deleteComponent(p.id)}><Trash2 size={16}/></button></li>})}</ul>:<p className="hint">Your canvas is empty. Add a component from the library to start a drawing.</p>}
    </div>}

   </aside>
  </div>
  {showDrawings&&<DrawingLibrary library={updateActiveDrawing(library,diagram)} onClose={()=>setShowDrawings(false)} onOpen={openDrawing} onCreate={title=>createDrawing(blankDiagram(title))} onRename={renameDrawing} onDelete={deleteDrawing} onDuplicate={id=>{const source=libraryRef.current.drawings.find(d=>d.id===id);if(source)createDrawing({...structuredClone(source.diagram),title:`${source.diagram.title} (copy)`})}}/>}
  {componentEditor&&<ComponentEditor initial={componentEditor==='new'?undefined:componentEditor} onClose={()=>setComponentEditor(null)} onSave={saveComponent}/>}
  {notice&&<div className="notice" role="status">{notice}</div>}
  {showHelp&&<div className="modal-backdrop" onClick={()=>setShowHelp(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowHelp(false)}><X size={20}/></button><span className="eyebrow">GETTING STARTED</span><h2>Build a senseBox wiring diagram</h2><div className="help-list"><div><Layers3/><span><strong>Add components</strong>Click or drag a component from the library to the canvas.</span></div><div><Waypoints/><span><strong>Connect ports</strong>Enable Ports to show connection points, then click a port and a compatible port on another component. The bottom-left legend explains the colors. Port colors indicate signal categories, not guaranteed electrical safety.</span></div><div><Move/><span><strong>Arrange your layout</strong>Drag boards to move, drag blank canvas to pan, use scroll to zoom, rotate in the inspector.</span></div><div><ImagePlus/><span><strong>Bring your own PNG</strong>Choose Add your own, select the board area, set its dimensions in millimeters and place connectors in the component editor.</span></div><div><ArrowDownToLine/><span><strong>Export</strong>Save a PNG, an SVG (which embeds your uploaded bitmap), or editable JSON for sharing and later import.</span></div></div><p className="warning-text">The MCU-S2, LED matrix, VL53L8CX and BLE-Bee use original board renderings. Other artwork is illustrative. Dimensions and connector placements are not verified hardware footprints or pinouts. Check exact JST/Qwiic type, pin ordering and voltage before wiring real hardware.</p><button className="primary-button wide" onClick={()=>setShowHelp(false)}>Start designing</button></div></div>}
 </div>
}
export default App
