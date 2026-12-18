/**
 * The component file format (`*.component.json`) and the ZIP download that bundles it with
 * its images. The same format is used for the shared catalog in src/catalog/.
 */
import { downloadBlob, readAsDataUrl } from './files'
import { CATEGORIES, CONNECTOR_KINDS, DIRECTIONS, ILLUSTRATIONS } from './model'
import type { ComponentDef, ComponentFace } from './model'
import { createArchive, readArchive } from './zipArchive'

export const COMPONENT_FORMAT = 'sensebox-component'
export type ComponentFile = { format: typeof COMPONENT_FORMAT; version: 1; component: ComponentDef }

const COMPONENT_ID = /^[a-zA-Z0-9_-]+$/
const HEX_COLOR = /^#[\da-f]{6}$/i
/** Either an embedded PNG/JPEG/WebP, or a file in public/components/. */
const COMPONENT_IMAGE =
  /^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+|components\/[A-Za-z0-9_./ -]+\.(png|jpg|jpeg|webp))$/i
const MAX_SIZE_MM = 500

type Json = Record<string, unknown>
const isObject = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)
const isFinite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isText = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const isOneOf = (v: unknown, values: readonly string[]) => typeof v === 'string' && values.includes(v)

class InvalidComponentError extends Error {
  constructor() {
    super('Invalid component file. Check its format, dimensions, image and connectors.')
  }
}

function check(condition: unknown): asserts condition {
  if (!condition) throw new InvalidComponentError()
}

function checkFace(face: Json) {
  const { image, imageFrame: frame, imageOutline: outline } = face
  if (image !== undefined) {
    check(typeof image === 'string' && COMPONENT_IMAGE.test(image) && !image.includes('..'))
  }
  if (frame !== undefined) {
    check(image && isObject(frame))
    const keys = ['width', 'height', 'x', 'y', 'cropWidth', 'cropHeight'] as const
    check(keys.every((k) => isFinite(frame[k])))
    const { width, height, x, y, cropWidth, cropHeight } = frame as Record<(typeof keys)[number], number>
    check(width > 0 && height > 0 && x >= 0 && y >= 0 && cropWidth > 0 && cropHeight > 0)
    check(x + cropWidth <= width + 0.01 && y + cropHeight <= height + 0.01)
  }
  if (outline !== undefined) {
    check(isObject(frame) && Array.isArray(outline) && outline.length >= 3)
    const { width, height } = frame as { width: number; height: number }
    check(
      outline.every(
        (p) => isObject(p) && isFinite(p.x) && isFinite(p.y) && p.x >= 0 && p.y >= 0 && p.x <= width && p.y <= height,
      ),
    )
  }
}

/** Validate a parsed component file and return its component. Throws on any problem. */
export function parseComponentFile(value: unknown): ComponentDef {
  check(isObject(value) && value.format === COMPONENT_FORMAT && value.version === 1)
  const d = value.component
  check(isObject(d))

  check(isText(d.id) && COMPONENT_ID.test(d.id) && isText(d.name))
  check(
    isOneOf(
      d.category,
      CATEGORIES.map((c) => c.value),
    ),
  )
  check(isOneOf(d.illustration, ILLUSTRATIONS))
  check(typeof d.color === 'string' && HEX_COLOR.test(d.color))
  check(isFinite(d.width) && isFinite(d.height))
  check(d.width > 0 && d.height > 0 && d.width <= MAX_SIZE_MM && d.height <= MAX_SIZE_MM)
  check(d.description === undefined || typeof d.description === 'string')
  check(d.layer === undefined || d.layer === 'below')

  check(Array.isArray(d.connectors))
  const ids = new Set<string>()
  for (const c of d.connectors) {
    check(isObject(c) && isText(c.id) && !ids.has(c.id) && isText(c.label))
    check(
      isOneOf(
        c.kind,
        CONNECTOR_KINDS.map((k) => k.value),
      ),
    )
    check(isOneOf(c.direction, DIRECTIONS))
    check(isFinite(c.x) && isFinite(c.y) && c.x >= 0 && c.x <= 1 && c.y >= 0 && c.y <= 1)
    check(c.standard === undefined || typeof c.standard === 'string')
    check(c.side === undefined || isOneOf(c.side, ['front', 'back']))
    check(c.mount === undefined || typeof c.mount === 'boolean')
    check(c.side !== 'back' || isObject(d.back))
    ids.add(c.id)
  }

  checkFace(d)
  if (d.back !== undefined) {
    check(isObject(d.back) && isText(d.back.image))
    checkFace(d.back)
  }

  // Repository files must not set the browser-only `custom` flag.
  const { custom: _custom, ...component } = d
  return component as ComponentDef
}

export function componentFile(component: ComponentDef): ComponentFile {
  const { custom: _custom, ...definition } = component
  return { format: COMPONENT_FORMAT, version: 1, component: definition }
}

/** Both faces of a component, so front and back images can be handled in one loop. */
const faces = (def: ComponentDef) =>
  [
    ['front', def],
    ['back', def.back],
  ] as const

/** A component file with all images embedded as data URLs. */
export async function portableComponentFile(component: ComponentDef): Promise<ComponentFile> {
  const portable: ComponentDef = { ...component, back: component.back ? { ...component.back } : undefined }
  for (const [, face] of faces(portable)) {
    if (!face?.image || face.image.startsWith('data:')) continue
    const response = await fetch(face.image)
    if (!response.ok) throw new Error('Could not load the component image.')
    face.image = await readAsDataUrl(await response.blob())
  }
  const file = componentFile(portable)
  parseComponentFile(file)
  return file
}

/**
 * A ZIP laid out like the repository, so contributors can extract it at the repository root:
 *   src/catalog/<id>.component.json
 *   public/components/<id>.png (and <id>-back.png for two-sided components)
 */
export async function componentArchive(component: ComponentDef) {
  const file = await portableComponentFile(component)
  const files = new Map<string, Uint8Array>()
  for (const [side, face] of faces(file.component)) {
    if (!face?.image) continue
    const match = face.image.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/)
    if (!match) throw new Error('Unsupported image format.')
    const extension = match[1] === 'jpeg' ? 'jpg' : match[1]
    const path = `components/${component.id}${side === 'back' ? '-back' : ''}.${extension}`
    files.set(
      `public/${path}`,
      Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0)),
    )
    face.image = path
  }
  const json = JSON.stringify(file, null, 2) + '\n'
  files.set(`src/catalog/${component.id}.component.json`, new TextEncoder().encode(json))
  return createArchive(files)
}

export async function downloadComponent(component: ComponentDef) {
  const archive = await componentArchive(component)
  downloadBlob(new Blob([archive as BlobPart], { type: 'application/zip' }), `${component.id}.zip`)
}

/** Read a component ZIP (from componentArchive) or a self-contained component JSON file. */
export async function importComponentFile(file: File): Promise<ComponentDef> {
  if (!file.name.toLowerCase().endsWith('.zip')) {
    return parseComponentFile(JSON.parse(await file.text()))
  }
  const files = readArchive(new Uint8Array(await file.arrayBuffer()))
  const definitions = [...files].filter(([name]) => name.endsWith('.component.json'))
  if (definitions.length !== 1) throw new Error('Choose an archive containing exactly one component.')

  const def = parseComponentFile(JSON.parse(new TextDecoder().decode(definitions[0][1])))
  for (const [, face] of faces(def)) {
    if (!face?.image || face.image.startsWith('data:')) continue
    const data = files.get(`public/${face.image}`)
    if (!data) throw new Error('The component image is missing from the archive.')
    const extension = face.image.split('.').pop()!.toLowerCase()
    const mime = extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : `image/${extension}`
    face.image = await readAsDataUrl(new Blob([data as BlobPart], { type: mime }))
  }
  return def
}

/** Turn repository image paths ("components/x.png") into URLs under the app's base path. */
export function resolveImagePaths(def: ComponentDef, baseUrl: string): ComponentDef {
  const resolve = <T extends ComponentFace>(face: T): T =>
    face.image?.startsWith('components/') ? { ...face, image: baseUrl + face.image } : face
  const resolved = resolve(def)
  return def.back ? { ...resolved, back: resolve(def.back) } : resolved
}
