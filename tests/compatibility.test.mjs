import { modelSource } from './catalog-loader.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
const source=modelSource
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}})
const {builtins,compatible}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'))
test('MCU-S2 A, B and C accept digital and analog in either connection order',()=>{
 const board=builtins.find(d=>d.id==='sensebox-mcu-s2')
 for(const id of ['a','d','gpio-c']){
  const port=board.connectors.find(c=>c.id===id)
  for(const kind of ['digital','analog','gpio']){
   assert.equal(compatible(port,{kind}),true)
   assert.equal(compatible({kind},port),true)
  }
  for(const kind of ['i2c','uart','power','xbee']){
   assert.equal(compatible(port,{kind}),false)
   assert.equal(compatible({kind},port),false)
  }
 }
 assert.equal(compatible({kind:'analog'},{kind:'digital'}),false)
})
