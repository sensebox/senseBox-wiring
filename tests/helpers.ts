import { readdirSync, readFileSync } from 'node:fs'
import { parseComponentFile } from '../src/core/componentFile'
import type { ComponentDef } from '../src/core/model'

export const catalogDir = new URL('../src/catalog/', import.meta.url)
export const publicDir = new URL('../public/', import.meta.url)

/** The raw catalog files, as stored in the repository. */
export const catalogFiles = readdirSync(catalogDir)
  .filter((name) => name.endsWith('.component.json'))
  .map((name) => ({ name, file: JSON.parse(readFileSync(new URL(name, catalogDir), 'utf8')) as unknown }))

export const catalog: ComponentDef[] = catalogFiles.map(({ file }) => parseComponentFile(file))
export const defs = new Map(catalog.map((d) => [d.id, d]))
export const def = (id: string) => {
  const d = defs.get(id)
  if (!d) throw new Error(`No catalog component ${id}`)
  return structuredClone(d)
}
