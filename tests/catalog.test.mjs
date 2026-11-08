import {test} from 'node:test'
import assert from 'node:assert/strict'
import {access} from 'node:fs/promises'
import {catalog,catalogFiles,fileApi,archiveApi} from './catalog-loader.mjs'
const {parseComponentFile,componentFile,portableComponentFile}=fileApi

test('all shared component files validate, have unique stable IDs, and resolve local images',async()=>{
 assert.equal(new Set(catalog.map(d=>d.id)).size,catalog.length)
 for(const [i,def] of catalog.entries()){
  assert.equal(catalogFiles[i].name,`${def.id}.component.json`)
  assert.equal(def.custom,undefined)
  for(const face of [def,def.back])if(face?.image?.startsWith('components/'))await access(new URL('../public/'+face.image,import.meta.url))
 }
 for(const id of ['sensebox-mcu-s2','sensebox-mcu-s3','ble-bee','vl53l8cx','hdc1080','sensebox-led-matrix','dps310','ltr329','oled','button'])assert.ok(catalog.some(d=>d.id===id),id)
})
test('portable components roundtrip image, crop, outline, millimeters and connector IDs without local ownership',async()=>{
 const def={...catalog.find(d=>d.id==='hdc1080'),custom:true,image:'data:image/png;base64,aGVsbG8=',imageOutline:[{x:248,y:222},{x:1697,y:222},{x:800,y:1671}]}
 const portable=await portableComponentFile(def)
 const restored=parseComponentFile(JSON.parse(JSON.stringify(portable)))
 const {custom,...expected}=def
 assert.deepEqual(restored,expected)
 assert.equal(portable.version,1)
})
test('reject malformed versions, duplicate ports, invalid geometry and unsafe image sources',()=>{
 const base=componentFile(catalog.find(d=>d.id==='hdc1080'))
 for(const mutate of [
  f=>f.version=2,f=>f.component.width=0,f=>f.component.connectors.push(f.component.connectors[0]),
  f=>f.component.connectors[0].x=2,f=>f.component.imageFrame.cropWidth=9000,
  f=>f.component.image='https://example.com/tracker.png',f=>f.component.image='components/../private.png',
  f=>f.component.image='data:image/svg+xml;base64,PHN2Zz4=',f=>f.component.imageOutline=[{x:1,y:1}]
 ]){const file=structuredClone(base);mutate(file);assert.throws(()=>parseComponentFile(file))}
})

test('ZIP separates the original image from the repository-ready definition',async()=>{
 const def={...catalog.find(d=>d.id==='hdc1080'),image:'data:image/png;base64,aGVsbG8='}
 const bytes=await fileApi.componentArchive(def),files=archiveApi.readArchive(bytes)
 assert.deepEqual([...files.keys()].sort(),['public/components/hdc1080.png','src/catalog/hdc1080.component.json'])
 assert.equal(new TextDecoder().decode(files.get('public/components/hdc1080.png')),'hello')
 const restored=parseComponentFile(JSON.parse(new TextDecoder().decode(files.get('src/catalog/hdc1080.component.json'))))
 assert.equal(restored.image,'components/hdc1080.png')
 assert.deepEqual(restored.connectors,def.connectors)
 const broken=bytes.slice();broken[60]^=255;assert.throws(()=>archiveApi.readArchive(broken))
})

test('two-sided components validate and package both image files',async()=>{
 const def=structuredClone(catalog.find(d=>d.id==='sensebox-eye'))
 def.image='data:image/png;base64,ZnJvbnQ='
 def.back.image='data:image/png;base64,YmFjaw=='
 const files=archiveApi.readArchive(await fileApi.componentArchive(def))
 assert.equal(new TextDecoder().decode(files.get('public/components/sensebox-eye.png')),'front')
 assert.equal(new TextDecoder().decode(files.get('public/components/sensebox-eye-back.png')),'back')
 const parsed=parseComponentFile(JSON.parse(new TextDecoder().decode(files.get('src/catalog/sensebox-eye.component.json'))))
 assert.equal(parsed.back.image,'components/sensebox-eye-back.png')
 assert.equal(parsed.connectors.find(c=>c.id==='battery').side,'back')
 const invalid=componentFile(structuredClone(def));invalid.component.back.image='javascript:alert(1)';assert.throws(()=>parseComponentFile(invalid))
 const noBack=componentFile({...def,back:undefined});assert.throws(()=>parseComponentFile(noBack))
})
