/** Text and arrow annotations drawn on top of the wiring diagram. */

export type Annotation = { id: string; x: number; y: number; color: string } & (
  | { kind: 'text'; text: string; fontSize: number; background: boolean }
  | { kind: 'arrow'; x2: number; y2: number; strokeWidth: number }
)

export type ArrowHandle = 'start' | 'end'

export const GRID_SIZE = 22

export const snapValue = (value: number, enabled: boolean) =>
  enabled ? Math.round(value / GRID_SIZE) * GRID_SIZE : value

/** Move a whole annotation, or only one end of an arrow when a handle is given. */
export function moveAnnotation(a: Annotation, dx: number, dy: number, snap: boolean, handle?: ArrowHandle): Annotation {
  if (a.kind === 'arrow' && handle === 'end') {
    return { ...a, x2: snapValue(a.x2 + dx, snap), y2: snapValue(a.y2 + dy, snap) }
  }
  const x = snapValue(a.x + dx, snap)
  const y = snapValue(a.y + dy, snap)
  if (a.kind === 'arrow' && !handle) {
    return { ...a, x, y, x2: a.x2 + x - a.x, y2: a.y2 + y - a.y }
  }
  return { ...a, x, y }
}

const HEX_COLOR = /^#[\da-f]{6}$/i

/** Validate annotations from storage or an imported file. Older diagrams have none. */
export function validAnnotations(value: unknown): value is Annotation[] | undefined {
  if (value === undefined) return true
  if (!Array.isArray(value)) return false
  const ids = new Set<string>()
  return value.every((a) => {
    if (
      !a ||
      typeof a.id !== 'string' ||
      ids.has(a.id) ||
      !Number.isFinite(a.x) ||
      !Number.isFinite(a.y) ||
      !HEX_COLOR.test(a.color)
    ) {
      return false
    }
    ids.add(a.id)
    if (a.kind === 'text') {
      return (
        typeof a.text === 'string' &&
        Number.isFinite(a.fontSize) &&
        a.fontSize >= 8 &&
        a.fontSize <= 48 &&
        typeof a.background === 'boolean'
      )
    }
    return (
      a.kind === 'arrow' &&
      Number.isFinite(a.x2) &&
      Number.isFinite(a.y2) &&
      Number.isFinite(a.strokeWidth) &&
      a.strokeWidth >= 1 &&
      a.strokeWidth <= 10
    )
  })
}
