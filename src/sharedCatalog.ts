import { parseComponentFile } from './componentFile'

const files=import.meta.glob('./catalog/*.component.json',{eager:true,import:'default'})
const ids=new Set<string>()
export const sharedCatalog=Object.entries(files).map(([path,file])=>{
 try{
  const component=parseComponentFile(file)
  if(ids.has(component.id))throw new Error(`Duplicate component ID: ${component.id}`)
  ids.add(component.id)
  for(const face of [component,component.back])if(face?.image?.startsWith('components/'))face.image=import.meta.env.BASE_URL+face.image
  return component
 }catch(error){throw new Error(`${path}: ${(error as Error).message}`)}
})
