import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compile,modelSource} from './catalog-loader.mjs'
const {builtins,connectorPosition,connectorDirection,componentFace,visibleSide}=await import(compile(modelSource))
const eye=builtins.find(d=>d.id==='sensebox-eye')
test('switching sides uses the matching image without changing component identity or size',()=>{
 const back=componentFace(eye,'back')
 assert.equal(back.id,eye.id);assert.equal(back.width,eye.width);assert.equal(back.height,eye.height)
 assert.equal(back.image,eye.back.image);assert.deepEqual(back.imageFrame,eye.back.imageFrame)
 assert.equal(visibleSide({side:'back'},builtins.find(d=>d.id==='hdc1080')),'front')
})
test('opposite-face cable endpoints mirror horizontally and rotate with the board',()=>{
 const port={id:'test',side:'back',x:.2,y:.7,direction:'left'}
 for(const rotation of [0,90,180,270]){
  const back={x:300,y:400,rotation,side:'back'},front={...back,side:'front'}
  assert.deepEqual(connectorPosition(front,eye,port),connectorPosition(back,eye,{...port,x:.8}))
  assert.deepEqual(connectorDirection(front,port),connectorDirection(back,{...port,direction:'right'}))
 }
})
