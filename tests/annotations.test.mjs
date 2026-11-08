import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import ts from 'typescript'
const source=await readFile(new URL('../src/annotationModel.ts',import.meta.url),'utf8')
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}})
const {snapValue,moveAnnotation,validAnnotations}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'))
const text={id:'text',kind:'text',text:'Line one\nLine two',x:22,y:44,color:'#29352b',fontSize:20,background:true}
const arrow={id:'arrow',kind:'arrow',x:22,y:44,x2:154,y2:88,color:'#62a044',strokeWidth:3}
test('grid snapping uses the visible 22-unit grid, including negative coordinates',()=>{
 assert.equal(snapValue(34,true),44);assert.equal(snapValue(-34,true),-44);assert.equal(snapValue(34,false),34)
 assert.deepEqual(moveAnnotation(text,12,12,true),{...text,x:44,y:66})
})
test('moving an arrow preserves its shape; endpoint handles move only the selected end',()=>{
 assert.deepEqual(moveAnnotation(arrow,12,12,true),{...arrow,x:44,y:66,x2:176,y2:110})
 assert.deepEqual(moveAnnotation(arrow,12,12,true,'end'),{...arrow,x2:176,y2:110})
 assert.deepEqual(moveAnnotation(arrow,12,12,true,'start'),{...arrow,x:44,y:66})
 assert.equal(arrow.x,22)
})
test('annotations roundtrip with JSON and older diagrams need no annotations field',()=>{
 assert.equal(validAnnotations(undefined),true)
 assert.equal(validAnnotations(JSON.parse(JSON.stringify([text,arrow]))),true)
 for(const invalid of [null,{},[text,text],[{...text,fontSize:500}],[{...arrow,x2:NaN}],[{...arrow,strokeWidth:0}],[{...text,color:'url(bad)'}]])assert.equal(validAnnotations(invalid),false)
})
