import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const source = await readFile(new URL('../src/wiring.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } })
const { cableGeometry, cableWireColors } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

test('straight cables keep four parallel wires connected across diagonal and moved endpoints', () => {
  for (const to of [{x:100,y:80},{x:-50,y:140},{x:0,y:0}]) {
    const geometry=cableGeometry({x:0,y:0},to,{x:-1,y:0},{x:1,y:0},true)
    assert.equal(geometry.wires.length,4)
    for (const wire of geometry.wires) {
      const [x1,y1,x2,y2]=wire.path.match(/-?\d+(?:\.\d+)?/g).map(Number)
      assert.ok([x1,y1,x2,y2].every(Number.isFinite))
      assert.ok(Math.abs(x2-x1-to.x)<1e-10)
      assert.ok(Math.abs(y2-y1-to.y)<1e-10)
    }
  }
})
test('existing cables remain curved by default', () => {
  assert.match(cableGeometry({x:0,y:0},{x:100,y:80},{x:1,y:0},{x:-1,y:0}).center,/ C /)
})

test('automatic power cables use two wires and explicit colors override the default',()=>{
 assert.deepEqual(cableWireColors(undefined,true),['#202124','#e53935'])
 assert.equal(cableWireColors(undefined).length,4)
 assert.deepEqual(cableWireColors(['#ffffff','#ffffff'],true),['#ffffff','#ffffff'])
 assert.equal(cableWireColors([]).length,4)
 assert.equal(cableWireColors(['invalid'],true).length,2)
})
test('custom bundles stay centered for straight and curved cables and retain duplicate colors',()=>{
 for(const straight of [true,false])for(const count of [1,2,8]){
  const colors=Array(count).fill('#123456')
  const geometry=cableGeometry({x:0,y:0},{x:100,y:0},{x:1,y:0},{x:-1,y:0},straight,colors)
  assert.equal(geometry.wires.length,count)
  const starts=geometry.wires.map(w=>w.path.match(/-?\d+(?:\.\d+)?/g).slice(0,2).map(Number))
  assert.ok(Math.abs(starts.reduce((sum,p)=>sum+p[1],0))<.001)
  assert.equal(new Set(geometry.wires.map(w=>w.path)).size,count)
 }
})
