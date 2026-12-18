import { expect, test } from 'vitest'
import { moveAnnotation, snapValue, validAnnotations } from '../src/core/annotations'
import type { Annotation } from '../src/core/annotations'

const text: Annotation = {
  id: 'text',
  kind: 'text',
  text: 'Line one\nLine two',
  x: 22,
  y: 44,
  color: '#29352b',
  fontSize: 20,
  background: true,
}
const arrow: Annotation = {
  id: 'arrow',
  kind: 'arrow',
  x: 22,
  y: 44,
  x2: 154,
  y2: 88,
  color: '#62a044',
  strokeWidth: 3,
}

test('snapping uses the 22-unit grid, including negative coordinates', () => {
  expect(snapValue(34, true)).toBe(44)
  expect(snapValue(-34, true)).toBe(-44)
  expect(snapValue(34, false)).toBe(34)
  expect(moveAnnotation(text, 12, 12, true)).toEqual({ ...text, x: 44, y: 66 })
})

test('moving an arrow keeps its shape; handles move only one end', () => {
  expect(moveAnnotation(arrow, 12, 12, true)).toEqual({ ...arrow, x: 44, y: 66, x2: 176, y2: 110 })
  expect(moveAnnotation(arrow, 12, 12, true, 'end')).toEqual({ ...arrow, x2: 176, y2: 110 })
  expect(moveAnnotation(arrow, 12, 12, true, 'start')).toEqual({ ...arrow, x: 44, y: 66 })
  expect(arrow.x).toBe(22)
})

test('annotations roundtrip through JSON; older diagrams without annotations are valid', () => {
  expect(validAnnotations(undefined)).toBe(true)
  expect(validAnnotations(JSON.parse(JSON.stringify([text, arrow])))).toBe(true)
  const invalid = [
    null,
    {},
    [text, text],
    [{ ...text, fontSize: 500 }],
    [{ ...arrow, x2: NaN }],
    [{ ...arrow, strokeWidth: 0 }],
    [{ ...text, color: 'url(bad)' }],
  ]
  for (const value of invalid) expect(validAnnotations(value)).toBe(false)
})
