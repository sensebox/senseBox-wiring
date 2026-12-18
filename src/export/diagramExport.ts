/** Turn the live canvas into a standalone SVG or PNG file. */
import { sizeOf } from '../core/model'
import type { ComponentDef, Placed } from '../core/model'
import { embedImages, embedLabelFont } from './embedAssets'

const SVG_NS = 'http://www.w3.org/2000/svg'
const MARGIN = 55
const MAX_PNG_SIZE = 3000

type Box = { x1: number; y1: number; x2: number; y2: number }

/** Bounding boxes of the boards, with room for their labels. */
function componentBoxes(components: Placed[], defs: Map<string, ComponentDef>): Box[] {
  return components.flatMap((p) => {
    const def = defs.get(p.defId)
    if (!def) return []
    const { w, h } = sizeOf(def)
    const rotated = p.rotation % 180 !== 0
    const width = rotated ? h : w
    const height = rotated ? w : h
    return [
      { x1: p.x - width / 2 - 20, y1: p.y - height / 2 - 35, x2: p.x + width / 2 + 20, y2: p.y + height / 2 + 45 },
    ]
  })
}

/** Bounding box of an SVG element in the coordinates of the root SVG. */
function elementBox(root: SVGSVGElement, element: SVGGraphicsElement): Box | null {
  const matrix = element.getCTM()
  const rootMatrix = root.getCTM()
  if (!matrix || !rootMatrix) return null
  const transform = rootMatrix.inverse().multiply(matrix)
  const b = element.getBBox()
  const corners = [
    [b.x, b.y],
    [b.x + b.width, b.y],
    [b.x, b.y + b.height],
    [b.x + b.width, b.y + b.height],
  ].map(([x, y]) => new DOMPoint(x, y).matrixTransform(transform))
  const xs = corners.map((p) => p.x)
  const ys = corners.map((p) => p.y)
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
}

/** Center of everything drawn on the canvas, or null if it is empty. */
export function drawingCenter(stage: SVGSVGElement) {
  const boxes = Array.from(stage.querySelectorAll<SVGGElement>('.placed, .cable, .canvas-annotation'))
    .map((el) => elementBox(stage, el))
    .filter((b): b is Box => !!b)
  if (!boxes.length) return null
  const x1 = Math.min(...boxes.map((b) => b.x1))
  const x2 = Math.max(...boxes.map((b) => b.x2))
  const y1 = Math.min(...boxes.map((b) => b.y1))
  const y2 = Math.max(...boxes.map((b) => b.y2))
  return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }
}

/**
 * Serialize the canvas as a self-contained SVG, cropped to the drawing.
 * Elements with the class `editor-only` (selection outlines, port targets, grid) are removed.
 */
export async function renderDiagramSvg(
  stage: SVGSVGElement,
  components: Placed[],
  defs: Map<string, ComponentDef>,
): Promise<string> {
  const clone = stage.cloneNode(true) as SVGSVGElement
  clone.querySelectorAll('.editor-only').forEach((el) => el.remove())

  const boxes = componentBoxes(components, defs)
  stage.querySelectorAll<SVGGElement>('.board-label, .canvas-annotation').forEach((el) => {
    const box = elementBox(stage, el)
    if (box) boxes.push(box)
  })
  const x1 = boxes.length ? Math.min(...boxes.map((b) => b.x1)) - MARGIN : 0
  const y1 = boxes.length ? Math.min(...boxes.map((b) => b.y1)) - MARGIN : 0
  const x2 = boxes.length ? Math.max(...boxes.map((b) => b.x2)) + MARGIN : 1200
  const y2 = boxes.length ? Math.max(...boxes.map((b) => b.y2)) + MARGIN : 760
  const width = x2 - x1
  const height = y2 - y1

  clone.setAttribute('viewBox', `${x1} ${y1} ${width} ${height}`)
  clone.setAttribute('width', String(Math.ceil(width)))
  clone.setAttribute('height', String(Math.ceil(height)))
  clone.setAttribute('xmlns', SVG_NS)
  clone.style.backgroundColor = '#ffffff'

  const background = document.createElementNS(SVG_NS, 'rect')
  for (const [key, value] of Object.entries({ x: x1, y: y1, width, height })) {
    background.setAttribute(key, String(value))
  }
  background.setAttribute('fill', 'white')
  clone.insertBefore(background, clone.firstChild)

  await Promise.all([embedImages(clone), embedLabelFont(clone)])
  return new XMLSerializer().serializeToString(clone)
}

/** Render an SVG document into a PNG (up to 3× resolution, at most 3000 px on the long side). */
export function svgToPng(xml: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      const factor = Math.min(3, MAX_PNG_SIZE / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * factor)
      canvas.height = Math.round(image.height * factor)
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG conversion failed'))), 'image/png')
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('PNG conversion failed'))
    }
    image.src = url
  })
}
