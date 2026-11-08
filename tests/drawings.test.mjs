import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import ts from 'typescript'
const {outputText}=ts.transpileModule(await readFile(new URL('../src/drawingLibrary.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}})
const {readDrawingLibrary,updateActiveDrawing,blankDiagram}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'))
test('migration preserves the original circuit and persists stable drawing identity',()=>{
 const old={...blankDiagram('Existing circuit'),components:[{id:'one',defId:'hdc1080',x:30,y:40,rotation:0}]}
 const first=readDrawingLibrary({getItem:()=>null},old)
 assert.equal(first.drawings[0].diagram,old)
 assert.equal(first.activeId,first.drawings[0].id)
 const reopened=readDrawingLibrary({getItem:()=>JSON.stringify(first)},blankDiagram())
 assert.deepEqual(reopened,first)
})
test('autosave changes only the active circuit, preserving other drawings',()=>{
 const first={id:'a',diagram:blankDiagram('A'),updatedAt:'2026-01-01'},second={id:'b',diagram:blankDiagram('B'),updatedAt:'2026-01-01'}
 const library={version:1,activeId:'b',drawings:[first,second]}
 const updated=updateActiveDrawing(library,{...second.diagram,title:'B renamed'})
 assert.equal(updated.drawings[0],first)
 assert.equal(updated.drawings[1].diagram.title,'B renamed')
 assert.equal(library.drawings[1].diagram.title,'B')
})
test('missing active IDs recover a saved drawing and malformed storage falls back safely',()=>{
 const saved={version:1,activeId:'missing',drawings:[{id:'a',diagram:blankDiagram('Saved'),updatedAt:'2026-01-01'}]}
 assert.equal(readDrawingLibrary({getItem:()=>JSON.stringify(saved)},blankDiagram()).activeId,'a')
 assert.equal(readDrawingLibrary({getItem:()=>'{broken'},blankDiagram('Fallback')).drawings[0].diagram.title,'Fallback')
})
