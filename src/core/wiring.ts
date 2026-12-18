/** Cable colors and the SVG paths of the individual wires in a cable. */
import type { Point } from './model'

export const WIRE_COLORS = ['#202124', '#e53935', '#36a852', '#f4ce32'] as const
export const WIRE_COLOR_NAMES = ['Black', 'Red', 'Green', 'Yellow'] as const
export const POWER_WIRE_COLORS = ['#202124', '#e53935'] as const
export const MAX_WIRES = 8

/** Distance between neighbouring wires in a cable. */
export const WIRE_SPACING = 3.2

/** Custom colors if valid; otherwise black/red for power cables and the Qwiic colors for the rest. */
export function cableWireColors(wires: unknown, power = false): readonly string[] {
  const valid =
    Array.isArray(wires) &&
    wires.length >= 1 &&
    wires.length <= MAX_WIRES &&
    wires.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))
  if (valid) return wires
  return power ? POWER_WIRE_COLORS : WIRE_COLORS
}

/** Offset of wire `index` from the cable center, so the bundle stays centered. */
const wireOffset = (index: number, count: number) => (index - (count - 1) / 2) * WIRE_SPACING

/**
 * Geometry of a cable from `from` to `to`, leaving in directions `a` and `b`.
 * Returns the center path (for hit-testing and selection) and one path per wire,
 * each offset along the curve normal.
 */
export function cableGeometry(
  from: Point,
  to: Point,
  a: Point,
  b: Point,
  straight = false,
  colors: readonly string[] = WIRE_COLORS,
) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y)

  if (straight) {
    const normal = distance ? { x: -(to.y - from.y) / distance, y: (to.x - from.x) / distance } : { x: 0, y: 1 }
    return {
      center: `M ${from.x} ${from.y} L ${to.x} ${to.y}`,
      wires: colors.map((color, index) => {
        const offset = wireOffset(index, colors.length)
        const dx = normal.x * offset
        const dy = normal.y * offset
        return { color, path: `M ${from.x + dx} ${from.y + dy} L ${to.x + dx} ${to.y + dy}` }
      }),
    }
  }

  // Cubic Bézier with control points along each connector's direction.
  const handle = Math.max(45, Math.min(200, distance * 0.48))
  const p = { x: from.x + a.x * handle, y: from.y + a.y * handle }
  const q = { x: to.x + b.x * handle, y: to.y + b.y * handle }
  const center = `M ${from.x} ${from.y} C ${p.x} ${p.y}, ${q.x} ${q.y}, ${to.x} ${to.y}`

  const SAMPLES = 96
  const samples: { point: Point; normal: Point }[] = []
  let normal = { x: -a.y, y: a.x }
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES
    const u = 1 - t
    const point = {
      x: u * u * u * from.x + 3 * u * u * t * p.x + 3 * u * t * t * q.x + t * t * t * to.x,
      y: u * u * u * from.y + 3 * u * u * t * p.y + 3 * u * t * t * q.y + t * t * t * to.y,
    }
    const dx = 3 * u * u * (p.x - from.x) + 6 * u * t * (q.x - p.x) + 3 * t * t * (to.x - q.x)
    const dy = 3 * u * u * (p.y - from.y) + 6 * u * t * (q.y - p.y) + 3 * t * t * (to.y - q.y)
    const length = Math.hypot(dx, dy)
    if (length > 0.0001) normal = { x: -dy / length, y: dx / length }
    samples.push({ point, normal })
  }

  const wires = colors.map((color, index) => {
    const offset = wireOffset(index, colors.length)
    const path = samples
      .map(({ point, normal }, i) => {
        const x = (point.x + normal.x * offset).toFixed(3)
        const y = (point.y + normal.y * offset).toFixed(3)
        return `${i ? 'L' : 'M'} ${x} ${y}`
      })
      .join(' ')
    return { color, path }
  })
  return { center, wires }
}
