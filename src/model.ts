import { sharedCatalog } from './sharedCatalog'
import type { Annotation } from './annotationModel'
export type ConnectorKind = 'i2c' | 'digital' | 'analog' | 'uart' | 'power' | 'generic' | 'xbee' | 'gpio'
export type BoardSide = 'front' | 'back'
export type Direction = 'left' | 'right' | 'top' | 'bottom'
export type Connector = { id: string; label: string; kind: ConnectorKind; x: number; y: number; direction: Direction; standard?: string; side?: BoardSide }
export type ComponentFace = {
 image?: string;
 imageOutline?: { x:number; y:number }[];
 imageFrame?: { width:number; height:number; x:number; y:number; cropWidth:number; cropHeight:number };
}
export type ComponentDef = {
  id: string; name: string; category: 'controllers' | 'sensors' | 'displays' | 'other';
  width: number; height: number; connectors: Connector[]; color: string; illustration: 'mcu'|'sensor'|'display'|'custom'; image?: string;
  imageOutline?: { x:number; y:number }[];
  imageFrame?: { width: number; height: number; x: number; y: number; cropWidth: number; cropHeight: number };
  back?: ComponentFace;
  description?: string; custom?: boolean
}
export type Placed = { id: string; defId: string; x: number; y: number; rotation: number; label?: string; labelSize?: number; side?: BoardSide }
export type Endpoint = { componentId: string; connectorId: string }
export type Cable = { id: string; from: Endpoint; to: Endpoint; straight?: boolean; wires?: string[] }
export type Diagram = { version: 1; title: string; components: Placed[]; cables: Cable[]; annotations?: Annotation[] }
export const labelSizeOf = (p: Placed) => typeof p.labelSize === 'number' && Number.isFinite(p.labelSize) ? Math.min(48, Math.max(8, p.labelSize)) : 13
export const scale = 3.4
export const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
export const kinds: { value: ConnectorKind; label: string; color: string }[] = [
  { value: 'i2c', label: 'I²C / Qwiic', color: '#37a4d6' }, { value: 'digital', label: 'Digital', color: '#ed9d41' },
  { value: 'gpio', label: 'Digital / Analog', color: '#b785ab' }, { value: 'analog', label: 'Analog', color: '#ac75d2' }, { value: 'uart', label: 'UART', color: '#54b58d' },
  { value: 'xbee', label: 'XBee slot', color: '#927253' }, { value: 'power', label: 'Power', color: '#e46e73' }, { value: 'generic', label: 'Generic', color: '#8293a4' }
]
export const kindColor = (k: ConnectorKind) => kinds.find(x => x.value === k)?.color ?? '#8293a4'
export const compatible = (a: Connector, b: Connector) => {
  if (a.kind === b.kind) return true
  if (a.kind === 'xbee' || b.kind === 'xbee') return false
  if (a.kind === 'generic' || b.kind === 'generic') return true
  return (a.kind === 'gpio' && (b.kind === 'digital' || b.kind === 'analog')) ||
    (b.kind === 'gpio' && (a.kind === 'digital' || a.kind === 'analog'))
}
export const sizeOf = (d: ComponentDef) => ({ w: d.width * scale, h: d.height * scale })
export const visibleSide=(p:Placed,d:ComponentDef):BoardSide=>p.side==='back'&&d.back?.image?'back':'front'
export function componentFace(d:ComponentDef,side:BoardSide):ComponentDef {
 return side==='back'&&d.back?.image?{...d,image:d.back.image,imageFrame:d.back.imageFrame,imageOutline:d.back.imageOutline}:d
}
export function connectorPosition(p: Placed, d: ComponentDef, c: Connector) {
  const {w,h} = sizeOf(d); const flipped=(c.side??'front')!==visibleSide(p,d); const dx = ((flipped?1-c.x:c.x) - .5) * w; const dy = (c.y - .5) * h
  const r = p.rotation * Math.PI / 180
  return { x: p.x + dx * Math.cos(r) - dy * Math.sin(r), y: p.y + dx * Math.sin(r) + dy * Math.cos(r) }
}
export function connectorDirection(p: Placed, c: Connector) {
  const v = c.direction === 'left' ? {x:-1,y:0} : c.direction === 'right' ? {x:1,y:0} : c.direction === 'top' ? {x:0,y:-1} : {x:0,y:1}
  if((p.side??'front')!==(c.side??'front'))v.x=-v.x
  const r = p.rotation * Math.PI / 180
  return {x:v.x*Math.cos(r)-v.y*Math.sin(r), y:v.x*Math.sin(r)+v.y*Math.cos(r)}
}
export const builtins: ComponentDef[] = sharedCatalog
export const example: Diagram = {
  version: 1, title: 'My senseBox circuit',
  components: [
    {id:'mcu-demo',defId:'sensebox-mcu-s2',x:420,y:350,rotation:0},
    {id:'temp-demo',defId:'vl53l8cx',x:790,y:175,rotation:0},
    {id:'oled-demo',defId:'sensebox-led-matrix',x:825,y:480,rotation:0}
  ],
  cables: [
    {id:'wire-1',from:{componentId:'mcu-demo',connectorId:'i2c2'},to:{componentId:'temp-demo',connectorId:'i2c'}},
    {id:'wire-2',from:{componentId:'mcu-demo',connectorId:'d'},to:{componentId:'oled-demo',connectorId:'digital'}}
  ]
}
