/**
 * Create or edit a custom component: upload a top-down image per face, select the board
 * (rectangle or freeform outline), enter its real size and place its connectors.
 */
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { downloadComponent } from '../core/componentFile'
import { readAsDataUrl } from '../core/files'
import { CATEGORIES, clamp, CONNECTOR_KINDS, DIRECTIONS, kindColor, uid } from '../core/model'
import type { BoardSide, ComponentDef, ComponentFace, Connector, Point } from '../core/model'

type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
type Crop = { x: number; y: number; cropWidth: number; cropHeight: number }
type Mode = 'crop' | 'outline' | 'ports'
type Drag = {
  /** Connector being moved. */
  id?: string
  /** Outline vertex being moved. */
  vertex?: number
  /** Crop corner being moved; x/y is then the opposite (fixed) corner. */
  corner?: Corner
  x: number
  y: number
  before: Crop
}

const CORNERS: Corner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MAX_IMAGE_BYTES = 2_500_000
const MAX_SIZE_MM = 500
const EMPTY_CROP: Crop = { x: 0, y: 0, cropWidth: 1, cropHeight: 1 }

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not decode image.'))
    img.src = src
  })
}

const sideOf = (c: Connector) => c.side ?? 'front'

const polygonArea = (points: Point[]) =>
  Math.abs(
    points.reduce((sum, p, i) => {
      const q = points[(i + 1) % points.length]
      return sum + p.x * q.y - q.x * p.y
    }, 0),
  ) / 2

export function ComponentEditor({
  initial,
  onClose,
  onSave,
}: {
  initial?: ComponentDef
  onClose: () => void
  /** Returns false if the component could not be stored. */
  onSave: (def: ComponentDef) => boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const componentId = useRef(initial?.id ?? `custom-${uid()}`)

  // The face being edited lives in state; the other face is parked here.
  const [side, setSide] = useState<BoardSide>('front')
  const faces = useRef<Record<BoardSide, ComponentFace>>({
    front: { image: initial?.image, imageFrame: initial?.imageFrame, imageOutline: initial?.imageOutline },
    back: initial?.back ?? {},
  })

  const [name, setName] = useState(initial?.name ?? 'My sensor')
  const [category, setCategory] = useState<ComponentDef['category']>(initial?.category ?? 'sensors')
  const [drawBelow, setDrawBelow] = useState(initial?.layer === 'below')
  const [width, setWidth] = useState(initial?.width ?? 25)
  const [height, setHeight] = useState(initial?.height ?? 25)

  const [image, setImage] = useState(initial?.image ?? '')
  const [natural, setNatural] = useState({
    width: initial?.imageFrame?.width ?? 0,
    height: initial?.imageFrame?.height ?? 0,
  })
  const [crop, setCrop] = useState<Crop>(initial?.imageFrame ?? EMPTY_CROP)
  const [outline, setOutline] = useState<Point[]>(initial?.imageOutline ?? [])
  /** Outline points while drawing; copied to `outline` when closed. */
  const [vertices, setVertices] = useState<Point[]>(initial?.imageOutline ?? [])

  const [ports, setPorts] = useState<Connector[]>(initial?.connectors.map((p) => ({ ...p })) ?? [])
  const [selected, setSelected] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>(initial ? 'ports' : 'crop')
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const drag = useRef<Drag | null>(null)
  /** Incremented on every image load so stale loads are ignored. */
  const loadToken = useRef(0)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.showModal()
    return () => {
      loadToken.current++
      previous?.focus()
    }
  }, [])

  const applyFullImage = (img: HTMLImageElement) => {
    setNatural({ width: img.naturalWidth, height: img.naturalHeight })
    setCrop({ x: 0, y: 0, cropWidth: img.naturalWidth, cropHeight: img.naturalHeight })
  }

  // An imported component may have an image without a crop: use the whole image.
  useEffect(() => {
    if (!initial?.image || initial.imageFrame) return
    void loadImage(initial.image).then(applyFullImage, () => {})
  }, [initial])

  const currentFace = (): ComponentFace => ({
    image: image || undefined,
    imageFrame: image ? { ...natural, ...crop } : undefined,
    imageOutline: outline.length >= 3 ? outline : undefined,
  })

  const changeSide = (next: BoardSide) => {
    if (next === side) return
    if (mode === 'outline') {
      setError('Close the outline before changing sides, or choose Rectangle.')
      return
    }
    faces.current[side] = currentFace()
    const face = faces.current[next]
    const frame = face.imageFrame
    setSide(next)
    setImage(face.image ?? '')
    setOutline(face.imageOutline ?? [])
    setVertices(face.imageOutline ?? [])
    setNatural({ width: frame?.width ?? 0, height: frame?.height ?? 0 })
    setCrop(frame ?? EMPTY_CROP)
    setMode(face.image ? 'ports' : 'crop')
    setPlacing(false)
    setSelected(null)
    setError('')

    const token = ++loadToken.current
    if (face.image && !frame) {
      setLoading(true)
      loadImage(face.image).then(
        (img) => {
          if (token !== loadToken.current) return
          applyFullImage(img)
          setLoading(false)
        },
        () => {
          if (token !== loadToken.current) return
          setError('Could not load this view.')
          setLoading(false)
        },
      )
    }
  }

  const uploadImage = async (file?: File) => {
    if (!file) return
    setError('')
    if (!IMAGE_TYPES.includes(file.type)) return setError('Choose a PNG, JPG or WebP image.')
    if (file.size > MAX_IMAGE_BYTES) return setError('Choose an image smaller than 2.5 MB.')
    const token = ++loadToken.current
    setLoading(true)
    try {
      const data = await readAsDataUrl(file)
      const img = await loadImage(data)
      if (token !== loadToken.current) return
      setImage(data)
      setOutline([])
      setVertices([])
      applyFullImage(img)
      setMode('crop')
      setPlacing(false)
    } catch (e) {
      if (token === loadToken.current) setError((e as Error).message)
    } finally {
      if (token === loadToken.current) setLoading(false)
    }
  }

  // --- Image stage interaction ----------------------------------------------

  const validSize = [width, height].every((v) => Number.isFinite(v) && v > 0 && v <= MAX_SIZE_MM)
  /** While selecting the board the whole image is shown; while placing ports only the crop. */
  const view: Crop = mode === 'ports' ? crop : { x: 0, y: 0, cropWidth: natural.width, cropHeight: natural.height }
  const markerRadius = Math.max(view.cropWidth, view.cropHeight) * 0.016

  /** Pointer position in source-image pixels, limited to the visible area. */
  const imagePoint = (e: PointerEvent): Point => {
    const matrix = svg.current?.getScreenCTM()
    if (!matrix) return { x: 0, y: 0 }
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    return {
      x: clamp(p.x, view.x, view.x + view.cropWidth),
      y: clamp(p.y, view.y, view.y + view.cropHeight),
    }
  }

  /** Image pixel → connector fraction of the crop. */
  const toFraction = (p: Point) => ({ x: (p.x - crop.x) / crop.cropWidth, y: (p.y - crop.y) / crop.cropHeight })

  const updatePort = (patch: Partial<Connector>) =>
    setPorts((all) => all.map((c) => (c.id === selected ? { ...c, ...patch } : c)))

  const onStagePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    const p = imagePoint(e)
    if (mode === 'outline') {
      setVertices((v) => [...v, p])
    } else if (mode === 'crop') {
      // Start a new rectangle.
      setOutline([])
      drag.current = { ...p, before: crop }
      e.currentTarget.setPointerCapture(e.pointerId)
    } else if (placing) {
      const id = uid()
      const position = toFraction(p)
      setPorts((all) => [
        ...all,
        {
          id,
          label: `Port ${all.length + 1}`,
          kind: 'i2c',
          side,
          standard: 'JST / Qwiic',
          ...position,
          direction: p.x < crop.x + crop.cropWidth / 2 ? 'left' : 'right',
        },
      ])
      setSelected(id)
      setPlacing(false)
    }
  }

  const onStagePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d) return
    const p = imagePoint(e)
    if (d.vertex !== undefined) {
      setVertices((v) => v.map((q, i) => (i === d.vertex ? p : q)))
    } else if (d.id) {
      const { x, y } = toFraction(p)
      setPorts((all) => all.map((c) => (c.id === d.id ? { ...c, x: clamp(x, 0, 1), y: clamp(y, 0, 1) } : c)))
    } else if (d.corner) {
      const left = d.corner.endsWith('left')
      const top = d.corner.startsWith('top')
      const x = left ? Math.min(p.x, d.x - 1) : Math.max(p.x, d.x + 1)
      const y = top ? Math.min(p.y, d.y - 1) : Math.max(p.y, d.y + 1)
      setCrop({ x: Math.min(x, d.x), y: Math.min(y, d.y), cropWidth: Math.abs(x - d.x), cropHeight: Math.abs(y - d.y) })
    } else {
      setCrop({
        x: Math.min(d.x, p.x),
        y: Math.min(d.y, p.y),
        cropWidth: Math.max(1, Math.abs(d.x - p.x)),
        cropHeight: Math.max(1, Math.abs(d.y - p.y)),
      })
    }
  }

  const onStagePointerUp = () => {
    const d = drag.current
    const drawingRectangle = d && !d.id && d.vertex === undefined && !d.corner
    // A click without dragging would create a tiny crop: keep the previous one.
    if (drawingRectangle && (crop.cropWidth < 3 || crop.cropHeight < 3)) setCrop(d.before)
    drag.current = null
  }

  const startDrag = (e: PointerEvent, next: Drag) => {
    drag.current = next
    svg.current?.setPointerCapture(e.pointerId)
  }

  const closeOutline = () => {
    if (vertices.length < 3 || polygonArea(vertices) < 1) {
      setError('Select at least three points enclosing an area.')
      return
    }
    const xs = vertices.map((p) => p.x)
    const ys = vertices.map((p) => p.y)
    const x = Math.min(...xs)
    const y = Math.min(...ys)
    const next = { x, y, cropWidth: Math.max(...xs) - x, cropHeight: Math.max(...ys) - y }
    // Keep connectors of this face at the same image position within the new bounds.
    setPorts((all) =>
      all.map((p) =>
        sideOf(p) !== side
          ? p
          : {
              ...p,
              x: clamp((crop.x + p.x * crop.cropWidth - x) / next.cropWidth, 0, 1),
              y: clamp((crop.y + p.y * crop.cropHeight - y) / next.cropHeight, 0, 1),
            },
      ),
    )
    setOutline(vertices)
    setCrop(next)
    setMode('ports')
    setError('')
  }

  // --- Saving ----------------------------------------------------------------

  const buildDefinition = (): ComponentDef | null => {
    if (mode === 'outline') {
      setError('Close the outline before saving, or choose Rectangle.')
      return null
    }
    if (!name.trim() || !validSize || ports.some((p) => !p.label.trim())) {
      setError('Enter a name, dimensions between 0 and 500 mm, and a name for each connector.')
      return null
    }
    const front = side === 'front' ? currentFace() : faces.current.front
    const back = side === 'back' ? currentFace() : faces.current.back
    if (back.image && !front.image) {
      setError('Upload a front image before saving a two-sided component.')
      return null
    }
    if (ports.some((p) => p.side === 'back') && !back.image) {
      setError('Upload a back image for the back connectors.')
      return null
    }
    return {
      ...initial,
      id: componentId.current,
      name: name.trim(),
      category,
      width,
      height,
      ...front,
      back: back.image ? back : undefined,
      custom: true,
      color: initial?.color ?? '#438343',
      illustration: 'custom',
      layer: drawBelow ? 'below' : undefined,
      connectors: ports.map((p) => ({ ...p, label: p.label.trim() })),
    }
  }

  const save = () => {
    const definition = buildDefinition()
    if (definition && !onSave(definition)) {
      setError('Storage is full. Use a smaller image or export and remove unused custom components before saving.')
    }
  }

  const download = async () => {
    const definition = buildDefinition()
    if (!definition) return
    setDownloading(true)
    try {
      await downloadComponent(definition)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setDownloading(false)
    }
  }

  // --- Rendering ---------------------------------------------------------------

  const port = ports.find((p) => p.id === selected)
  const facePorts = ports.filter((p) => sideOf(p) === side)

  const hint = loading
    ? 'Loading image…'
    : !image
      ? 'Upload a top-down PNG, JPG or WebP (max. 2.5 MB).'
      : mode === 'outline'
        ? 'Click around the board edge, then close the outline. Drag points to refine the shape.'
        : mode === 'crop'
          ? 'Drag a rectangle around the board, then drag its corners to resize it. Dimensions apply to the selected area.'
          : placing
            ? 'Click on the board to place the new connector.'
            : 'Drag connector dots to position them. Click a dot to edit its connection.'

  const buttonClass = (active: boolean) => (active ? 'primary-button' : 'outline-button')

  return (
    <dialog
      ref={dialog}
      className="component-editor"
      aria-labelledby="component-editor-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <div>
          <h2 id="component-editor-title">{initial ? 'Edit component' : 'Create component'}</h2>
          <p>Select the board, set its real size, then place its connectors.</p>
        </div>
        <button className="icon-button" aria-label="Close component editor" onClick={onClose}>
          <X size={20} />
        </button>
      </header>

      <div className="component-editor-body">
        <section className="component-editor-preview">
          <div className="editor-face-tabs" role="group" aria-label="Component face">
            {(['front', 'back'] as const).map((face) => (
              <button
                key={face}
                className={buttonClass(side === face)}
                aria-pressed={side === face}
                disabled={loading}
                onClick={() => changeSide(face)}
              >
                {face === 'front' ? 'Front view' : 'Back view'}
              </button>
            ))}
            <span>Each face has its own image, crop and connectors.</span>
          </div>

          <div className="editor-image-tools">
            <label className="outline-button">
              {image ? 'Replace image' : 'Upload image'}
              <input
                aria-label="Upload component image"
                type="file"
                accept={IMAGE_TYPES.join(',')}
                onChange={(e) => {
                  void uploadImage(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
            <button
              className={buttonClass(mode !== 'ports')}
              disabled={!image}
              onClick={() => {
                if (mode === 'ports') {
                  setVertices(outline)
                  setMode(outline.length ? 'outline' : 'crop')
                }
                setPlacing(false)
              }}
            >
              1. Select board
            </button>
            <button className={buttonClass(mode === 'ports')} disabled={!image} onClick={() => setMode('ports')}>
              2. Place connectors
            </button>
          </div>

          {mode !== 'ports' && (
            <div className="editor-outline-tools" role="group" aria-label="Board selection shape">
              <button
                className={buttonClass(mode === 'crop')}
                aria-pressed={mode === 'crop'}
                disabled={!image}
                onClick={() => {
                  setOutline([])
                  setMode('crop')
                  setPlacing(false)
                }}
              >
                Rectangle
              </button>
              <button
                className={buttonClass(mode === 'outline')}
                aria-pressed={mode === 'outline'}
                disabled={!image}
                onClick={() => {
                  if (mode !== 'outline') setVertices(outline)
                  setMode('outline')
                  setPlacing(false)
                }}
              >
                Freeform outline
              </button>
            </div>
          )}

          <p className="hint">{hint}</p>

          <div className="editor-image-stage">
            {image && natural.width > 0 ? (
              <svg
                ref={svg}
                aria-label="Component image editor"
                viewBox={`${view.x} ${view.y} ${view.cropWidth} ${view.cropHeight}`}
                onPointerDown={onStagePointerDown}
                onPointerMove={onStagePointerMove}
                onPointerUp={onStagePointerUp}
                onPointerCancel={() => {
                  if (drag.current && !drag.current.id) setCrop(drag.current.before)
                  drag.current = null
                }}
              >
                <defs>
                  <clipPath id="component-editor-image-clip">
                    {mode === 'ports' && outline.length >= 3 ? (
                      <polygon points={outline.map((p) => `${p.x},${p.y}`).join(' ')} />
                    ) : (
                      <rect x={view.x} y={view.y} width={view.cropWidth} height={view.cropHeight} />
                    )}
                  </clipPath>
                </defs>
                <image
                  href={image}
                  width={natural.width}
                  height={natural.height}
                  clipPath="url(#component-editor-image-clip)"
                />

                {mode === 'outline' && (
                  <OutlineOverlay
                    vertices={vertices}
                    radius={markerRadius}
                    onVertexDown={(e, i) => {
                      if (e.button !== 0) return
                      e.stopPropagation()
                      startDrag(e, { vertex: i, ...vertices[i], before: crop })
                    }}
                  />
                )}

                {mode === 'crop' && (
                  <CropOverlay
                    crop={crop}
                    natural={natural}
                    radius={markerRadius}
                    onCornerDown={(e, corner) => {
                      if (e.button !== 0) return
                      e.preventDefault()
                      e.stopPropagation()
                      const left = corner.endsWith('left')
                      const top = corner.startsWith('top')
                      startDrag(e, {
                        corner,
                        x: crop.x + (left ? crop.cropWidth : 0),
                        y: crop.y + (top ? crop.cropHeight : 0),
                        before: crop,
                      })
                    }}
                  />
                )}

                {mode === 'ports' &&
                  facePorts.map((c, i) => (
                    <g
                      key={c.id}
                      transform={`translate(${crop.x + c.x * crop.cropWidth} ${crop.y + c.y * crop.cropHeight})`}
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => {
                        e.stopPropagation()
                        setSelected(c.id)
                        setPlacing(false)
                        startDrag(e, { id: c.id, ...imagePoint(e), before: crop })
                      }}
                    >
                      <circle
                        r={markerRadius * 1.3}
                        fill={kindColor(c.kind)}
                        stroke={selected === c.id ? '#ffdd35' : 'white'}
                        strokeWidth={markerRadius * 0.25}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={markerRadius * 1.5}
                        fill="white"
                        pointerEvents="none"
                      >
                        {i + 1}
                      </text>
                      <title>{c.label}</title>
                    </g>
                  ))}
              </svg>
            ) : (
              <p>Upload an image to select the board and position connectors.</p>
            )}
          </div>

          {image && mode === 'outline' && (
            <div className="editor-outline-tools">
              <button className="primary-button" disabled={vertices.length < 3} onClick={closeOutline}>
                Close outline
              </button>
              <button
                className="outline-button"
                disabled={!vertices.length}
                onClick={() => setVertices((v) => v.slice(0, -1))}
              >
                Undo point
              </button>
              <button className="quiet-button" onClick={() => setVertices([])}>
                Start over
              </button>
            </div>
          )}

          {image && mode === 'crop' && <CropFields crop={crop} natural={natural} onChange={setCrop} />}
        </section>

        <section className="component-editor-fields">
          <label>
            Name
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value as ComponentDef['category'])}>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <div className="prop-grid">
            <label>
              Width (mm)
              <input
                type="number"
                min="0.1"
                max={MAX_SIZE_MM}
                step="0.1"
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
              />
            </label>
            <label>
              Height (mm)
              <input
                type="number"
                min="0.1"
                max={MAX_SIZE_MM}
                step="0.1"
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
              />
            </label>
          </div>
          <p className="hint">
            Dimensions apply to the selected board area. Connector positions are relative to that area.
          </p>
          <label className="annotation-option">
            <input type="checkbox" checked={drawBelow} onChange={(e) => setDrawBelow(e.target.checked)} /> Draw behind
            other components (e.g. cables that plug under a board)
          </label>

          <h3>{side === 'front' ? 'Front' : 'Back'} connectors</h3>
          <button
            className="outline-button wide"
            disabled={!image || loading}
            onClick={() => {
              setMode('ports')
              setPlacing(!placing)
            }}
          >
            <Plus size={16} />
            {placing ? 'Cancel placement' : 'Add connector'}
          </button>
          <div className="editor-port-list">
            {facePorts.map((c, i) => (
              <button
                key={c.id}
                className={c.id === selected ? 'active' : ''}
                onClick={() => {
                  setSelected(c.id)
                  setMode('ports')
                  setPlacing(false)
                }}
              >
                <span style={{ background: kindColor(c.kind) }}>{i + 1}</span>
                {c.label}
              </button>
            ))}
          </div>

          {port && (
            <ConnectorFields
              port={port}
              onChange={updatePort}
              onRemove={() => {
                setPorts((all) => all.filter((c) => c.id !== port.id))
                setSelected(null)
              }}
            />
          )}
        </section>
      </div>

      <footer>
        {error && <p role="alert">{error}</p>}
        <span>Save to your library or download a reusable component file.</span>
        <button className="outline-button" disabled={loading || downloading} onClick={() => void download()}>
          {downloading ? 'Downloading…' : 'Download component'}
        </button>
        <button className="outline-button" onClick={onClose}>
          Cancel
        </button>
        <button
          className="primary-button"
          disabled={loading || !validSize || !name.trim() || (!!image && !natural.width)}
          onClick={save}
        >
          {initial ? 'Save component' : 'Create component'}
        </button>
      </footer>
    </dialog>
  )
}

function OutlineOverlay({
  vertices,
  radius,
  onVertexDown,
}: {
  vertices: Point[]
  radius: number
  onVertexDown: (e: PointerEvent, index: number) => void
}) {
  return (
    <>
      <polyline
        points={vertices.map((p) => `${p.x},${p.y}`).join(' ')}
        fill="none"
        stroke="#00b4e4"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {vertices.map((p, i) => (
        <circle
          key={i}
          data-outline-point={i}
          cx={p.x}
          cy={p.y}
          r={radius * 0.6}
          fill={i === 0 ? '#62a044' : 'white'}
          stroke="#00b4e4"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          style={{ cursor: 'move' }}
          onPointerDown={(e) => onVertexDown(e, i)}
        />
      ))}
    </>
  )
}

/** Darkens everything outside the crop and shows draggable corner handles. */
function CropOverlay({
  crop,
  natural,
  radius,
  onCornerDown,
}: {
  crop: Crop
  natural: { width: number; height: number }
  radius: number
  onCornerDown: (e: PointerEvent, corner: Corner) => void
}) {
  return (
    <>
      <path
        d={`M0 0H${natural.width}V${natural.height}H0Z M${crop.x} ${crop.y}v${crop.cropHeight}h${crop.cropWidth}v-${crop.cropHeight}Z`}
        fill="#16251b"
        fillOpacity=".55"
        fillRule="evenodd"
        pointerEvents="none"
      />
      <rect
        x={crop.x}
        y={crop.y}
        width={crop.cropWidth}
        height={crop.cropHeight}
        fill="none"
        stroke="#00b4e4"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {CORNERS.map((corner) => {
        const left = corner.endsWith('left')
        const top = corner.startsWith('top')
        return (
          <g
            key={corner}
            data-crop-corner={corner}
            aria-label={`Resize ${corner} crop corner`}
            transform={`translate(${crop.x + (left ? 0 : crop.cropWidth)} ${crop.y + (top ? 0 : crop.cropHeight)})`}
            style={{ cursor: left === top ? 'nwse-resize' : 'nesw-resize' }}
            onPointerDown={(e) => onCornerDown(e, corner)}
          >
            <rect x={-radius} y={-radius} width={radius * 2} height={radius * 2} fill="transparent" />
            <rect
              x={-radius * 0.45}
              y={-radius * 0.45}
              width={radius * 0.9}
              height={radius * 0.9}
              fill="white"
              stroke="#00b4e4"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
            <title>Drag to resize crop</title>
          </g>
        )
      })}
    </>
  )
}

/** Numeric crop inputs in image pixels. */
function CropFields({
  crop,
  natural,
  onChange,
}: {
  crop: Crop
  natural: { width: number; height: number }
  onChange: (update: (crop: Crop) => Crop) => void
}) {
  const fields = [
    { key: 'x', label: 'Left (px)', min: 0 },
    { key: 'y', label: 'Top (px)', min: 0 },
    { key: 'cropWidth', label: 'Width (px)', min: 1 },
    { key: 'cropHeight', label: 'Height (px)', min: 1 },
  ] as const
  return (
    <div className="crop-fields">
      {fields.map(({ key, label, min }) => (
        <label key={key}>
          {label}
          <input
            type="number"
            min={min}
            value={Math.round(crop[key])}
            onChange={(e) => {
              const value = Number(e.target.value)
              onChange((c) => {
                const n = { ...c, [key]: value }
                n.x = clamp(n.x, 0, natural.width - 1)
                n.y = clamp(n.y, 0, natural.height - 1)
                n.cropWidth = clamp(n.cropWidth, 1, natural.width - n.x)
                n.cropHeight = clamp(n.cropHeight, 1, natural.height - n.y)
                return n
              })
            }}
          />
        </label>
      ))}
      <button
        className="quiet-button"
        onClick={() => onChange(() => ({ x: 0, y: 0, cropWidth: natural.width, cropHeight: natural.height }))}
      >
        Full image
      </button>
    </div>
  )
}

function ConnectorFields({
  port,
  onChange,
  onRemove,
}: {
  port: Connector
  onChange: (patch: Partial<Connector>) => void
  onRemove: () => void
}) {
  return (
    <div className="editor-port-fields">
      <label>
        Connector name
        <input value={port.label} onChange={(e) => onChange({ label: e.target.value })} />
      </label>
      <label>
        Connection type
        <select value={port.kind} onChange={(e) => onChange({ kind: e.target.value as Connector['kind'] })}>
          {CONNECTOR_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Connector standard
        <input
          placeholder="e.g. JST / Qwiic"
          value={port.standard ?? ''}
          onChange={(e) => onChange({ standard: e.target.value })}
        />
      </label>
      <label>
        Cable direction
        <select
          value={port.direction}
          onChange={(e) => onChange({ direction: e.target.value as Connector['direction'] })}
        >
          {DIRECTIONS.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="annotation-option">
        <input
          type="checkbox"
          checked={port.mount === true}
          onChange={(e) => onChange({ mount: e.target.checked || undefined })}
        />{' '}
        Plug: attaches directly to a matching socket (no cable). Direction points into the socket.
      </label>
      <div className="prop-grid">
        {(['x', 'y'] as const).map((axis) => (
          <label key={axis}>
            {axis.toUpperCase()} (%)
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={Math.round(port[axis] * 1000) / 10}
              onChange={(e) => onChange({ [axis]: clamp(Number(e.target.value) / 100, 0, 1) })}
            />
          </label>
        ))}
      </div>
      <button className="danger-button" onClick={onRemove}>
        <Trash2 size={15} /> Remove connector
      </button>
    </div>
  )
}
