/**
 * Core data types and geometry shared by the editor, the component catalog and the tests.
 * Everything here is plain data: no React, no browser APIs.
 */
import type { Annotation } from './annotations'

export type Point = { x: number; y: number }

// ---------------------------------------------------------------------------
// Component definitions (one per entry in src/catalog/*.component.json)
// ---------------------------------------------------------------------------

export type ConnectorKind = 'i2c' | 'digital' | 'analog' | 'gpio' | 'uart' | 'usb' | 'xbee' | 'power' | 'generic'
export type Direction = 'left' | 'right' | 'top' | 'bottom'
export type BoardSide = 'front' | 'back'
export type Category = 'controllers' | 'sensors' | 'displays' | 'other'
/** Fallback artwork drawn when a component has no image. */
export type Illustration = 'mcu' | 'sensor' | 'display' | 'custom'

export type Connector = {
  /** Stable ID. Saved diagrams reference it, so never change it once published. */
  id: string
  label: string
  kind: ConnectorKind
  /** Position as a fraction (0–1) of the board's width / height. */
  x: number
  y: number
  /** Direction in which a cable leaves the connector. */
  direction: Direction
  /** Physical connector, e.g. "JST" or "Qwiic". Informational only. */
  standard?: string
  /** Board face the connector is on. Defaults to front. */
  side?: BoardSide
  /**
   * A plug: the component attaches directly onto a free connector of the same kind on another
   * component (no cable is drawn). Example: the USB-C cable's plug. See core/mounting.ts.
   */
  mount?: boolean
}

/** Crop of the source image, in source-image pixels. */
export type ImageFrame = {
  width: number
  height: number
  x: number
  y: number
  cropWidth: number
  cropHeight: number
}

export type ComponentFace = {
  image?: string
  imageFrame?: ImageFrame
  /** Optional freeform outline (source-image pixels) used to clip the image. */
  imageOutline?: Point[]
}

export type ComponentDef = ComponentFace & {
  id: string
  name: string
  category: Category
  /** Real board size in millimeters. */
  width: number
  height: number
  connectors: Connector[]
  color: string
  illustration: Illustration
  back?: ComponentFace
  description?: string
  /** "below" draws the component behind all others, e.g. a cable whose plug goes under a board. */
  layer?: 'below'
  /** True for components created in this browser (never set in the shared catalog). */
  custom?: boolean
}

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'controllers', label: 'Controllers' },
  { value: 'sensors', label: 'Sensors' },
  { value: 'displays', label: 'Displays' },
  { value: 'other', label: 'Other' },
]

export const ILLUSTRATIONS: Illustration[] = ['mcu', 'sensor', 'display', 'custom']
export const DIRECTIONS: Direction[] = ['left', 'right', 'top', 'bottom']

export const CONNECTOR_KINDS: { value: ConnectorKind; label: string; color: string }[] = [
  { value: 'i2c', label: 'I²C / Qwiic', color: '#37a4d6' },
  { value: 'digital', label: 'Digital', color: '#ed9d41' },
  { value: 'gpio', label: 'Digital / Analog', color: '#b785ab' },
  { value: 'analog', label: 'Analog', color: '#ac75d2' },
  { value: 'uart', label: 'UART', color: '#54b58d' },
  { value: 'usb', label: 'USB', color: '#5c6bc0' },
  { value: 'xbee', label: 'XBee slot', color: '#927253' },
  { value: 'power', label: 'Power', color: '#e46e73' },
  { value: 'generic', label: 'Generic', color: '#8293a4' },
]

export const kindColor = (kind: ConnectorKind) => CONNECTOR_KINDS.find((k) => k.value === kind)?.color ?? '#8293a4'

export const kindLabel = (kind: ConnectorKind) => CONNECTOR_KINDS.find((k) => k.value === kind)?.label ?? kind

/**
 * Whether a cable may join two connectors. This compares signal categories only;
 * it is not an electrical or mechanical check.
 */
export function compatible(a: Pick<Connector, 'kind'>, b: Pick<Connector, 'kind'>) {
  if (a.kind === b.kind) return true
  if (a.kind === 'xbee' || b.kind === 'xbee') return false
  if (a.kind === 'generic' || b.kind === 'generic') return true
  const gpioMatch = (x: ConnectorKind, y: ConnectorKind) => x === 'gpio' && (y === 'digital' || y === 'analog')
  return gpioMatch(a.kind, b.kind) || gpioMatch(b.kind, a.kind)
}

// ---------------------------------------------------------------------------
// Diagrams (what the user draws)
// ---------------------------------------------------------------------------

/** A component instance on the canvas. x/y is its center in canvas units. */
export type Placed = {
  id: string
  defId: string
  x: number
  y: number
  rotation: number
  label?: string
  labelSize?: number
  /** Caption moved by the user, in canvas units from its default spot below the board (screen directions). */
  labelOffset?: Point
  labelHidden?: boolean
  side?: BoardSide
}

export type Endpoint = { componentId: string; connectorId: string }

export type Cable = {
  id: string
  from: Endpoint
  to: Endpoint
  straight?: boolean
  /** Custom wire colors; undefined uses the defaults. */
  wires?: string[]
}

export type Diagram = {
  version: 1
  title: string
  components: Placed[]
  cables: Cable[]
  annotations?: Annotation[]
}

export const LABEL_SIZE = { min: 8, max: 48, default: 13 }

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export const labelSizeOf = (p: Placed) =>
  typeof p.labelSize === 'number' && Number.isFinite(p.labelSize)
    ? clamp(p.labelSize, LABEL_SIZE.min, LABEL_SIZE.max)
    : LABEL_SIZE.default

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

/** Canvas units per millimeter. */
export const UNITS_PER_MM = 3.4

export const sizeOf = (d: ComponentDef) => ({ w: d.width * UNITS_PER_MM, h: d.height * UNITS_PER_MM })

/** The face that is shown: back only if requested and the component has a back image. */
export const visibleSide = (p: Pick<Placed, 'side'>, d: ComponentDef): BoardSide =>
  p.side === 'back' && d.back?.image ? 'back' : 'front'

/** The definition with the image of the given face. */
export function componentFace(d: ComponentDef, side: BoardSide): ComponentDef {
  if (side !== 'back' || !d.back?.image) return d
  return {
    ...d,
    image: d.back.image,
    imageFrame: d.back.imageFrame,
    imageOutline: d.back.imageOutline,
  }
}

const rotate = (v: Point, degrees: number): Point => {
  const r = (degrees * Math.PI) / 180
  return { x: v.x * Math.cos(r) - v.y * Math.sin(r), y: v.x * Math.sin(r) + v.y * Math.cos(r) }
}

/** Canvas position of a connector. Connectors on the hidden face are mirrored horizontally. */
export function connectorPosition(p: Placed, d: ComponentDef, c: Connector): Point {
  const { w, h } = sizeOf(d)
  const flipped = (c.side ?? 'front') !== visibleSide(p, d)
  const offset = rotate({ x: ((flipped ? 1 - c.x : c.x) - 0.5) * w, y: (c.y - 0.5) * h }, p.rotation)
  return { x: p.x + offset.x, y: p.y + offset.y }
}

const DIRECTION_VECTORS: Record<Direction, Point> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
}

/** Unit vector in which a cable leaves the connector, after rotation and flipping. */
export function connectorDirection(p: Placed, c: Connector): Point {
  const v = { ...DIRECTION_VECTORS[c.direction] }
  if ((p.side ?? 'front') !== (c.side ?? 'front')) v.x = -v.x
  return rotate(v, p.rotation)
}

/** The placed component, its definition and the connector an endpoint refers to. */
export function resolveEndpoint(e: Endpoint, components: Map<string, Placed>, defs: Map<string, ComponentDef>) {
  const placed = components.get(e.componentId)
  const def = placed && defs.get(placed.defId)
  const connector = def?.connectors.find((c) => c.id === e.connectorId)
  return placed && def && connector ? { placed, def, connector } : null
}

export const sameEndpoint = (a: Endpoint, b: Endpoint) =>
  a.componentId === b.componentId && a.connectorId === b.connectorId
