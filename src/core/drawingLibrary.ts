/** "My drawings": several diagrams saved in this browser, one of them active. */
import { validAnnotations } from './annotations'
import { uid } from './model'
import type { Diagram } from './model'

export const DRAWING_LIBRARY_KEY = 'sensebox-wiring-drawings-v1'

export type Drawing = { id: string; diagram: Diagram; updatedAt: string }
export type DrawingLibrary = { version: 1; activeId: string; drawings: Drawing[] }

export const blankDiagram = (title = 'Untitled circuit'): Diagram => ({
  version: 1,
  title,
  components: [],
  cables: [],
  annotations: [],
})

/** Shown the very first time the editor opens. */
export const exampleDiagram: Diagram = {
  version: 1,
  title: 'My senseBox circuit',
  components: [
    { id: 'mcu-demo', defId: 'sensebox-mcu-s2', x: 420, y: 350, rotation: 0 },
    { id: 'temp-demo', defId: 'vl53l8cx', x: 790, y: 175, rotation: 0 },
    { id: 'oled-demo', defId: 'sensebox-led-matrix', x: 825, y: 480, rotation: 0 },
  ],
  cables: [
    {
      id: 'wire-1',
      from: { componentId: 'mcu-demo', connectorId: 'i2c2' },
      to: { componentId: 'temp-demo', connectorId: 'i2c' },
    },
    {
      id: 'wire-2',
      from: { componentId: 'mcu-demo', connectorId: 'd' },
      to: { componentId: 'oled-demo', connectorId: 'digital' },
    },
  ],
}

/** Basic shape check for a diagram from storage or an imported file. */
export function isDiagram(value: unknown): value is Diagram {
  const d = value as Diagram | null
  return d?.version === 1 && Array.isArray(d.components) && Array.isArray(d.cables) && validAnnotations(d.annotations)
}

const isDrawing = (d: Drawing) =>
  typeof d.id === 'string' &&
  typeof d.updatedAt === 'string' &&
  d.diagram?.version === 1 &&
  typeof d.diagram.title === 'string' &&
  Array.isArray(d.diagram.components) &&
  Array.isArray(d.diagram.cables)

/**
 * Read the library from storage. If there is none (or it is broken), start a new library
 * containing `fallback`, e.g. a project saved by an older version of the editor.
 */
export function readDrawingLibrary(storage: Pick<Storage, 'getItem'>, fallback: Diagram): DrawingLibrary {
  try {
    const saved = JSON.parse(storage.getItem(DRAWING_LIBRARY_KEY) ?? 'null') as DrawingLibrary
    if (
      saved?.version === 1 &&
      Array.isArray(saved.drawings) &&
      saved.drawings.length &&
      saved.drawings.every(isDrawing) &&
      new Set(saved.drawings.map((d) => d.id)).size === saved.drawings.length
    ) {
      const activeExists = saved.drawings.some((d) => d.id === saved.activeId)
      return { ...saved, activeId: activeExists ? saved.activeId : saved.drawings[0].id }
    }
  } catch {
    // Fall through: the old single-drawing storage stays intact for migration.
  }
  return newLibrary(fallback)
}

export function newLibrary(diagram: Diagram): DrawingLibrary {
  const id = uid()
  return { version: 1, activeId: id, drawings: [{ id, diagram, updatedAt: now() }] }
}

export const activeDrawing = (library: DrawingLibrary) => library.drawings.find((d) => d.id === library.activeId)!

/** Store `diagram` as the active drawing, preserving all others. */
export function updateActiveDrawing(library: DrawingLibrary, diagram: Diagram): DrawingLibrary {
  return {
    ...library,
    drawings: library.drawings.map((d) =>
      d.id === library.activeId ? { ...d, diagram, updatedAt: d.diagram === diagram ? d.updatedAt : now() } : d,
    ),
  }
}

export function addDrawing(library: DrawingLibrary, diagram: Diagram): DrawingLibrary {
  const id = uid()
  return { ...library, activeId: id, drawings: [...library.drawings, { id, diagram, updatedAt: now() }] }
}

export function renameDrawing(library: DrawingLibrary, id: string, title: string): DrawingLibrary {
  return {
    ...library,
    drawings: library.drawings.map((d) =>
      d.id === id ? { ...d, diagram: { ...d.diagram, title }, updatedAt: now() } : d,
    ),
  }
}

/** Remove a drawing. The library is never empty: deleting the last one creates a blank drawing. */
export function deleteDrawing(library: DrawingLibrary, id: string): DrawingLibrary {
  const remaining = library.drawings.filter((d) => d.id !== id)
  if (!remaining.length) return newLibrary(blankDiagram())
  const activeId = id === library.activeId ? remaining[0].id : library.activeId
  return { ...library, activeId, drawings: remaining }
}

const now = () => new Date().toISOString()
