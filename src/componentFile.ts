import { createArchive, readArchive } from './componentArchive'
import type { ComponentDef } from './model'

export type ComponentFile = { format:'sensebox-component'; version:1; component:ComponentDef }
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
const text=(v:unknown):v is string=>typeof v==='string'&&!!v.trim()
const member=(v:unknown,values:string[])=>typeof v==='string'&&values.includes(v)
export function parseComponentFile(value:unknown):ComponentDef {
 const fail=():never=>{throw new Error('Invalid component file. Check its format, dimensions, image and connectors.')}
 if(!object(value)||value.format!=='sensebox-component'||value.version!==1||!object(value.component))return fail()
 const d=value.component
 if(!text(d.id)||!/^[a-zA-Z0-9_-]+$/.test(d.id)||!text(d.name)||!member(d.category,['controllers','sensors','displays','other'])||!member(d.illustration,['mcu','sensor','display','custom'])||!text(d.color)||!/^#[\da-f]{6}$/i.test(d.color))return fail()
 if(!finite(d.width)||!finite(d.height)||d.width<=0||d.height<=0||d.width>500||d.height>500||!Array.isArray(d.connectors))return fail()
 const ids=new Set<string>()
 for(const c of d.connectors){
  if(!object(c)||!text(c.id)||ids.has(c.id)||!text(c.label)||!member(c.kind,['i2c','digital','analog','uart','power','generic','xbee','gpio'])||!member(c.direction,['left','right','top','bottom'])||!finite(c.x)||!finite(c.y)||c.x<0||c.x>1||c.y<0||c.y>1||(c.standard!==undefined&&typeof c.standard!=='string'))return fail()
  if(c.side!==undefined&&!member(c.side,['front','back']))return fail()
  if(c.side==='back'&&!object(d.back))return fail()
  ids.add(c.id)
 }
 if(d.image!==undefined&&(typeof d.image!=='string'||!(/^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+|components\/[A-Za-z0-9_./ -]+\.(png|jpg|jpeg|webp))$/i.test(d.image))||d.image.includes('..')))return fail()
 if(d.description!==undefined&&typeof d.description!=='string')return fail()
 if(d.imageFrame!==undefined){
  const f=d.imageFrame
  if(!d.image||!object(f)||!['width','height','x','y','cropWidth','cropHeight'].every(k=>finite(f[k])))return fail()
  const {width,height,x,y,cropWidth,cropHeight}=f as Record<string,number>
  if(width<=0||height<=0||x<0||y<0||cropWidth<=0||cropHeight<=0||x+cropWidth>width+.01||y+cropHeight>height+.01)return fail()
 }
 if(d.imageOutline!==undefined){
  if(!object(d.imageFrame)||!Array.isArray(d.imageOutline)||d.imageOutline.length<3)return fail()
  const f=d.imageFrame as Record<string,number>
  if(!d.imageOutline.every(p=>object(p)&&finite(p.x)&&finite(p.y)&&p.x>=0&&p.y>=0&&p.x<=f.width&&p.y<=f.height))return fail()
 }
 if(d.back!==undefined){
  if(!object(d.back)||!text(d.back.image))return fail()
  parseComponentFile({format:'sensebox-component',version:1,component:{...d,back:undefined,connectors:[],image:d.back.image,imageFrame:d.back.imageFrame,imageOutline:d.back.imageOutline}})
 }
 // Do not allow repository files to set browser-specific ownership flags.
 const {custom: _custom,...component}=d
 return component as ComponentDef
}
export function componentFile(component:ComponentDef):ComponentFile {
 const {custom: _custom,...definition}=component
 return {format:'sensebox-component',version:1,component:definition}
}
export async function portableComponentFile(component:ComponentDef):Promise<ComponentFile> {
 const portable={...component,back:component.back?{...component.back}:undefined}
 for(const face of [portable,portable.back]){
 if(!face)continue
 let image=face.image
 if(image&&!image.startsWith('data:')){
  const response=await fetch(image)
  if(!response.ok)throw new Error('Could not load the component image.')
  const blob=await response.blob()
  image=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Could not read the component image.'));reader.readAsDataURL(blob)})
 }
 face.image=image
 }
 const file=componentFile(portable)
 parseComponentFile(file)
 return file
}

export async function componentArchive(component:ComponentDef) {
 const file=await portableComponentFile(component),files=new Map<string,Uint8Array>()
 for(const [side,face] of [['front',file.component],['back',file.component.back]] as const){
 if(!face?.image)continue
  const match=face.image.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/)
  if(!match)throw new Error('Unsupported image format.')
  const extension=match[1]==='jpeg'?'jpg':match[1],path=`components/${component.id}${side==='back'?'-back':''}.${extension}`
  files.set(`public/${path}`,Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0)))
  face.image=path
 }
 files.set(`src/catalog/${component.id}.component.json`,new TextEncoder().encode(JSON.stringify(file,null,2)+'\n'))
 return createArchive(files)
}
export async function importComponentFile(file:File):Promise<ComponentDef> {
 if(!file.name.toLowerCase().endsWith('.zip'))return parseComponentFile(JSON.parse(await file.text()))
 const files=readArchive(new Uint8Array(await file.arrayBuffer())),definitions=[...files].filter(([name])=>name.endsWith('.component.json'))
 if(definitions.length!==1)throw new Error('Choose an archive containing exactly one component.')
 const def=parseComponentFile(JSON.parse(new TextDecoder().decode(definitions[0][1])))
 for(const face of [def,def.back]){
 if(!face?.image||face.image.startsWith('data:'))continue
  const data=files.get(`public/${face.image}`)
  if(!data)throw new Error('The component image is missing from the archive.')
  const extension=face.image.split('.').pop()!.toLowerCase(),mime=extension==='jpg'||extension==='jpeg'?'image/jpeg':`image/${extension}`
  face.image=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Could not read image.'));reader.readAsDataURL(new Blob([data as BlobPart],{type:mime}))})
 }
 return def
}
export async function downloadComponent(component:ComponentDef) {
 const archive=await componentArchive(component)
 const blob=new Blob([archive as BlobPart],{type:'application/zip'})
 const url=URL.createObjectURL(blob),link=document.createElement('a')
 link.href=url;link.download=`${component.id}.zip`;link.click()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
}
