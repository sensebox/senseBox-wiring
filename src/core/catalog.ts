/**
 * The shared component catalog: every src/catalog/*.component.json file, found at build time.
 * To add a component, add a file there (see README) — no code changes needed.
 */
import { parseComponentFile, resolveImagePaths } from './componentFile'
import type { ComponentDef } from './model'

const files = import.meta.glob('../catalog/*.component.json', { eager: true, import: 'default' })

function loadCatalog(): ComponentDef[] {
  const ids = new Set<string>()
  return Object.entries(files).map(([path, file]) => {
    try {
      const component = parseComponentFile(file)
      if (ids.has(component.id)) throw new Error(`Duplicate component ID: ${component.id}`)
      ids.add(component.id)
      return resolveImagePaths(component, import.meta.env.BASE_URL)
    } catch (error) {
      throw new Error(`${path}: ${(error as Error).message}`)
    }
  })
}

export const builtinComponents = loadCatalog()
