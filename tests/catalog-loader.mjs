import {readFile,readdir} from 'node:fs/promises'
import ts from 'typescript'
export const compile=source=>'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText).toString('base64')
const archiveUrl=compile(await readFile(new URL('../src/componentArchive.ts',import.meta.url),'utf8'))
export const archiveApi=await import(archiveUrl)
export const fileApi=await import(compile((await readFile(new URL('../src/componentFile.ts',import.meta.url),'utf8')).replace("from './componentArchive'",`from '${archiveUrl}'`)))
export const catalogFiles=await Promise.all((await readdir(new URL('../src/catalog/',import.meta.url))).filter(n=>n.endsWith('.component.json')).map(async n=>({name:n,file:JSON.parse(await readFile(new URL('../src/catalog/'+n,import.meta.url),'utf8'))})))
export const catalog=catalogFiles.map(({file})=>fileApi.parseComponentFile(file))
export const modelSource=(await readFile(new URL('../src/model.ts',import.meta.url),'utf8')).replace("import { sharedCatalog } from './sharedCatalog'",`const sharedCatalog=${JSON.stringify(catalog)}`)
