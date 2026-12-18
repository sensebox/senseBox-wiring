import { expect, test } from 'vitest'
import { cableGeometry, cableWireColors } from '../src/core/wiring'

const numbers = (path: string) => path.match(/-?\d+(?:\.\d+)?/g)!.map(Number)

test('straight cables keep four parallel wires across diagonal and moved endpoints', () => {
  for (const to of [
    { x: 100, y: 80 },
    { x: -50, y: 140 },
    { x: 0, y: 0 },
  ]) {
    const geometry = cableGeometry({ x: 0, y: 0 }, to, { x: -1, y: 0 }, { x: 1, y: 0 }, true)
    expect(geometry.wires).toHaveLength(4)
    for (const wire of geometry.wires) {
      const [x1, y1, x2, y2] = numbers(wire.path)
      expect([x1, y1, x2, y2].every(Number.isFinite)).toBe(true)
      expect(x2 - x1).toBeCloseTo(to.x, 10)
      expect(y2 - y1).toBeCloseTo(to.y, 10)
    }
  }
})

test('cables are curved by default', () => {
  expect(cableGeometry({ x: 0, y: 0 }, { x: 100, y: 80 }, { x: 1, y: 0 }, { x: -1, y: 0 }).center).toMatch(/ C /)
})

test('power cables default to two wires; valid custom colors override the default', () => {
  expect(cableWireColors(undefined, true)).toEqual(['#202124', '#e53935'])
  expect(cableWireColors(undefined)).toHaveLength(4)
  expect(cableWireColors(['#ffffff', '#ffffff'], true)).toEqual(['#ffffff', '#ffffff'])
  expect(cableWireColors([])).toHaveLength(4)
  expect(cableWireColors(['invalid'], true)).toHaveLength(2)
})

test('custom bundles stay centered and keep duplicate colors', () => {
  for (const straight of [true, false]) {
    for (const count of [1, 2, 8]) {
      const colors = Array<string>(count).fill('#123456')
      const geometry = cableGeometry(
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        straight,
        colors,
      )
      expect(geometry.wires).toHaveLength(count)
      const startY = geometry.wires.map((w) => numbers(w.path)[1])
      expect(Math.abs(startY.reduce((sum, y) => sum + y, 0))).toBeLessThan(0.001)
      expect(new Set(geometry.wires.map((w) => w.path)).size).toBe(count)
    }
  }
})
