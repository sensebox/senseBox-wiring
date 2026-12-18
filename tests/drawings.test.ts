import { expect, test } from 'vitest'
import { blankDiagram, deleteDrawing, readDrawingLibrary, updateActiveDrawing } from '../src/core/drawingLibrary'
import type { DrawingLibrary } from '../src/core/drawingLibrary'

const storage = (value: unknown) => ({ getItem: () => (typeof value === 'string' ? value : JSON.stringify(value)) })

test('migration keeps the original circuit and a stable drawing identity', () => {
  const old = {
    ...blankDiagram('Existing circuit'),
    components: [{ id: 'one', defId: 'hdc1080', x: 30, y: 40, rotation: 0 }],
  }
  const first = readDrawingLibrary({ getItem: () => null }, old)
  expect(first.drawings[0].diagram).toBe(old)
  expect(first.activeId).toBe(first.drawings[0].id)
  expect(readDrawingLibrary(storage(first), blankDiagram())).toEqual(first)
})

test('autosave changes only the active drawing', () => {
  const a = { id: 'a', diagram: blankDiagram('A'), updatedAt: '2026-01-01' }
  const b = { id: 'b', diagram: blankDiagram('B'), updatedAt: '2026-01-01' }
  const library: DrawingLibrary = { version: 1, activeId: 'b', drawings: [a, b] }
  const updated = updateActiveDrawing(library, { ...b.diagram, title: 'B renamed' })
  expect(updated.drawings[0]).toBe(a)
  expect(updated.drawings[1].diagram.title).toBe('B renamed')
  expect(library.drawings[1].diagram.title).toBe('B')
})

test('a missing active ID recovers a saved drawing; broken storage falls back safely', () => {
  const saved = {
    version: 1,
    activeId: 'missing',
    drawings: [{ id: 'a', diagram: blankDiagram('Saved'), updatedAt: '2026-01-01' }],
  }
  expect(readDrawingLibrary(storage(saved), blankDiagram()).activeId).toBe('a')
  expect(readDrawingLibrary(storage('{broken'), blankDiagram('Fallback')).drawings[0].diagram.title).toBe('Fallback')
})

test('deleting the active drawing activates another; deleting the last creates a blank one', () => {
  const a = { id: 'a', diagram: blankDiagram('A'), updatedAt: '2026-01-01' }
  const b = { id: 'b', diagram: blankDiagram('B'), updatedAt: '2026-01-01' }
  const library: DrawingLibrary = { version: 1, activeId: 'a', drawings: [a, b] }
  expect(deleteDrawing(library, 'a').activeId).toBe('b')
  expect(deleteDrawing(library, 'b').activeId).toBe('a')
  const last = deleteDrawing({ ...library, drawings: [a] }, 'a')
  expect(last.drawings).toHaveLength(1)
  expect(last.drawings[0].diagram.title).toBe('Untitled circuit')
})
