import type { Diagram } from './model'
export const drawingLibraryKey='sensebox-wiring-drawings-v1'
export type Drawing={id:string;diagram:Diagram;updatedAt:string}
export type DrawingLibrary={version:1;activeId:string;drawings:Drawing[]}
export const blankDiagram=(title='Untitled circuit'):Diagram=>({version:1,title,components:[],cables:[],annotations:[]})
export function readDrawingLibrary(storage:Pick<Storage,'getItem'>,fallback:Diagram):DrawingLibrary {
 try{
  const saved=JSON.parse(storage.getItem(drawingLibraryKey)??'null') as DrawingLibrary
  if(saved?.version===1&&Array.isArray(saved.drawings)&&saved.drawings.length&&saved.drawings.every(d=>typeof d.id==='string'&&typeof d.updatedAt==='string'&&d.diagram?.version===1&&typeof d.diagram.title==='string'&&Array.isArray(d.diagram.components)&&Array.isArray(d.diagram.cables))&&new Set(saved.drawings.map(d=>d.id)).size===saved.drawings.length){
   return {...saved,activeId:saved.drawings.some(d=>d.id===saved.activeId)?saved.activeId:saved.drawings[0].id}
  }
 }catch{/* Leave the previous single-drawing storage intact during migration. */}
 const id=crypto.randomUUID()
 return {version:1,activeId:id,drawings:[{id,diagram:fallback,updatedAt:new Date().toISOString()}]}
}
export function updateActiveDrawing(library:DrawingLibrary,diagram:Diagram):DrawingLibrary {
 return {...library,drawings:library.drawings.map(d=>d.id===library.activeId?{...d,diagram,updatedAt:d.diagram===diagram?d.updatedAt:new Date().toISOString()}:d)}
}
