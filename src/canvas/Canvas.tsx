/**
 * The drawing surface: renders the diagram and handles panning, dragging components and
 * annotations, and clicking ports to create cables.
 */
import { useRef } from 'react'
import type { DragEvent, PointerEvent, RefObject } from 'react'
import { LocateFixed, Move, Waypoints, X, ZoomIn, ZoomOut } from 'lucide-react'
import { GRID_SIZE, moveAnnotation, snapValue } from '../core/annotations'
import type { Annotation, ArrowHandle } from '../core/annotations'
import { portOccupied } from '../core/connections'
import {
  CONNECTOR_KINDS,
  connectorDirection,
  connectorPosition,
  kindColor,
  resolveEndpoint,
  sameEndpoint,
  visibleSide,
} from '../core/model'
import type { ComponentDef, Connector, Diagram, Endpoint, Placed, Point } from '../core/model'
import type { Mount } from '../core/mounting'
import { WIRE_COLOR_NAMES, WIRE_COLORS } from '../core/wiring'
import type { CanvasView } from '../hooks/useCanvasView'
import type { DiagramHistory } from '../hooks/useDiagramHistory'
import { AnnotationShape } from './AnnotationShape'
import { CableShape } from './CableShape'
import type { CableEnd } from './CableShape'
import { ComponentShape } from './ComponentShape'

export type Selection = { kind: 'component' | 'cable' | 'annotation'; id: string } | null

/** MIME type used when dragging a component from the library onto the canvas. */
export const COMPONENT_DRAG_TYPE = 'application/sensebox-component'

type Drag =
  | { kind: 'pan'; start: Point; originalView: CanvasView['view'] }
  | {
      kind: 'component' | 'annotation' | 'label'
      id: string
      start: Point
      original: Point
      before: Diagram
      changed: boolean
      handle?: ArrowHandle
    }

type Props = {
  stageRef: RefObject<SVGSVGElement>
  canvas: CanvasView
  history: DiagramHistory
  defs: Map<string, ComponentDef>
  /** Components with mounted modules moved onto their slots. */
  components: Placed[]
  mounts: Mount[]
  selection: Selection
  onSelect: (selection: Selection) => void
  pending: Endpoint | null
  onCancelPending: () => void
  onPortClick: (placed: Placed, connector: Connector) => void
  onDropComponent: (defId: string, at: Point) => void
  showGrid: boolean
  showPorts: boolean
  onShowPortsChange: (show: boolean) => void
  snapToGrid: boolean
  flash: (message: string) => void
}

export function Canvas(props: Props) {
  const { stageRef, canvas, history, defs, components, mounts, selection, pending, snapToGrid } = props
  const { diagram } = history
  const { view } = canvas
  const drag = useRef<Drag | null>(null)
  const placedById = new Map(components.map((p) => [p.id, p]))
  const isSelected = (kind: NonNullable<Selection>['kind'], id: string) =>
    selection?.kind === kind && selection.id === id

  const cableEnd = (e: Endpoint): CableEnd | null => {
    const r = resolveEndpoint(e, placedById, defs)
    if (!r) return null
    return {
      point: connectorPosition(r.placed, r.def, r.connector),
      direction: connectorDirection(r.placed, r.connector),
      connector: r.connector,
    }
  }

  // --- Pointer handling ----------------------------------------------------

  const capture = (e: PointerEvent) => stageRef.current?.setPointerCapture(e.pointerId)

  const startPan = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.button !== 1) return
    e.preventDefault()
    drag.current = { kind: 'pan', start: { x: e.clientX, y: e.clientY }, originalView: canvas.viewRef.current }
    capture(e)
    props.onSelect(null)
  }

  const startComponentDrag = (e: PointerEvent<SVGGElement>, p: Placed) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    props.onSelect({ kind: 'component', id: p.id })
    if (mounts.some((m) => m.module.componentId === p.id)) {
      props.flash('This component is plugged in. Move the board it is plugged into, or unplug it first.')
      return
    }
    drag.current = {
      kind: 'component',
      id: p.id,
      start: { x: e.clientX, y: e.clientY },
      original: { x: p.x, y: p.y },
      before: structuredClone(history.diagramRef.current),
      changed: false,
    }
    capture(e)
  }

  /** Drag a component's caption; works for plugged-in components too. */
  const startLabelDrag = (e: PointerEvent<SVGGElement>, p: Placed) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    props.onSelect({ kind: 'component', id: p.id })
    drag.current = {
      kind: 'label',
      id: p.id,
      start: { x: e.clientX, y: e.clientY },
      original: p.labelOffset ?? { x: 0, y: 0 },
      before: structuredClone(history.diagramRef.current),
      changed: false,
    }
    capture(e)
  }

  const startAnnotationDrag = (e: PointerEvent<SVGElement>, a: Annotation, handle?: ArrowHandle) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    props.onCancelPending()
    props.onSelect({ kind: 'annotation', id: a.id })
    drag.current = {
      kind: 'annotation',
      id: a.id,
      start: { x: e.clientX, y: e.clientY },
      original: { x: a.x, y: a.y },
      before: structuredClone(history.diagramRef.current),
      changed: false,
      handle,
    }
    capture(e)
  }

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d) return
    if (d.kind === 'pan') {
      const delta = canvas.toCanvasDelta(e.clientX - d.start.x, e.clientY - d.start.y, d.originalView)
      canvas.setView({ ...d.originalView, x: d.originalView.x - delta.x, y: d.originalView.y - delta.y })
      return
    }
    const { x: dx, y: dy } = canvas.toCanvasDelta(e.clientX - d.start.x, e.clientY - d.start.y)
    // Ignore tiny movements so a click does not create an undo step.
    if (Math.abs(dx) + Math.abs(dy) <= 1 && !d.changed) return
    d.changed = true

    if (d.kind === 'component') {
      const x = snapValue(d.original.x + dx, snapToGrid)
      const y = snapValue(d.original.y + dy, snapToGrid)
      history.setDiagram((prev) => ({
        ...prev,
        components: prev.components.map((p) => (p.id === d.id ? { ...p, x, y } : p)),
      }))
    } else if (d.kind === 'label') {
      const labelOffset = { x: Math.round(d.original.x + dx), y: Math.round(d.original.y + dy) }
      history.setDiagram((prev) => ({
        ...prev,
        components: prev.components.map((p) => (p.id === d.id ? { ...p, labelOffset } : p)),
      }))
    } else {
      const original = d.before.annotations?.find((a) => a.id === d.id)
      if (!original) return
      const moved = moveAnnotation(original, dx, dy, snapToGrid, d.handle)
      history.setDiagram((prev) => ({
        ...prev,
        annotations: (prev.annotations ?? []).map((a) => (a.id === d.id ? moved : a)),
      }))
    }
  }

  const endDrag = () => {
    const d = drag.current
    if (d && d.kind !== 'pan' && d.changed) history.record(d.before)
    drag.current = null
  }

  const cancelDrag = () => {
    const d = drag.current
    if (d && d.kind !== 'pan') history.setDiagram(d.before)
    drag.current = null
  }

  const onDrop = (e: DragEvent<SVGSVGElement>) => {
    e.preventDefault()
    const id = e.dataTransfer.getData(COMPONENT_DRAG_TYPE) || e.dataTransfer.getData('text/plain')
    if (defs.has(id)) props.onDropComponent(id, canvas.toCanvas(e))
  }

  // --- Rendering -----------------------------------------------------------

  const pendingEnd = pending && cableEnd(pending)
  const isEmpty = !diagram.components.length && !diagram.annotations?.length

  return (
    <div className="canvas-container">
      <svg
        ref={stageRef}
        className="canvas-svg"
        tabIndex={-1}
        aria-label="Wiring canvas"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="none"
        onWheel={canvas.onWheel}
        onPointerDown={startPan}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={cancelDrag}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      >
        <defs>
          <pattern id="dot-grid" width={GRID_SIZE} height={GRID_SIZE} patternUnits="userSpaceOnUse">
            <circle cx="0" cy="0" r="1.2" fill="#c3cec0" opacity=".65" />
          </pattern>
          <filter id="cable-shadow" x="-20%" y="-40%" width="140%" height="180%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity=".16" />
          </filter>
        </defs>
        <rect
          className="editor-only"
          x={view.x}
          y={view.y}
          width={view.w}
          height={view.h}
          fill={props.showGrid ? 'url(#dot-grid)' : '#f7f9f4'}
        />

        {components.map((p) => {
          const def = defs.get(p.defId)
          if (!def) return null
          return (
            <ComponentShape
              key={p.id}
              placed={p}
              def={def}
              selected={isSelected('component', p.id)}
              onPointerDown={(e) => startComponentDrag(e, p)}
              onLabelPointerDown={(e) => startLabelDrag(e, p)}
            />
          )
        })}

        {diagram.cables.map((cable) => {
          // Mounted modules sit directly on their slot: no cable is drawn.
          if (mounts.some((m) => m.cableId === cable.id)) return null
          const from = cableEnd(cable.from)
          const to = cableEnd(cable.to)
          if (!from || !to) return null
          return (
            <CableShape
              key={cable.id}
              cable={cable}
              from={from}
              to={to}
              selected={isSelected('cable', cable.id)}
              onPointerDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
                props.onSelect({ kind: 'cable', id: cable.id })
                props.onCancelPending()
              }}
            />
          )
        })}

        {(diagram.annotations ?? []).map((a) => (
          <AnnotationShape
            key={a.id}
            annotation={a}
            selected={isSelected('annotation', a.id)}
            onPointerDown={(e, handle) => startAnnotationDrag(e, a, handle)}
          />
        ))}

        <PortTargets
          components={components}
          defs={defs}
          diagram={diagram}
          mounts={mounts}
          showColors={props.showPorts || pending !== null}
          onPortClick={props.onPortClick}
        />

        {pendingEnd && (
          <circle
            className="editor-only"
            cx={pendingEnd.point.x}
            cy={pendingEnd.point.y}
            r="15"
            stroke="#1cb3e8"
            fill="none"
            strokeWidth="2.5"
            strokeDasharray="5 4"
            pointerEvents="none"
          />
        )}

        {isEmpty && <EmptyCanvasHint x={view.x + view.w / 2} y={view.y + view.h / 2} />}
      </svg>

      {pending && (
        <div className="connection-toast">
          <Waypoints size={17} />
          <span>Click a compatible connector to connect</span>
          <button onClick={props.onCancelPending}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="canvas-controls">
        <ColorLegend showPorts={props.showPorts} onShowPortsChange={props.onShowPortsChange} />
        <div className="zoom-tools">
          <button title="Zoom out" onClick={() => canvas.zoom(1.2)}>
            <ZoomOut size={18} />
          </button>
          <span>{canvas.zoomPercent}%</span>
          <button title="Zoom in" onClick={() => canvas.zoom(1 / 1.2)}>
            <ZoomIn size={18} />
          </button>
          <div className="zoom-separator" />
          <button title="Center view" aria-label="Center view" onClick={canvas.center}>
            <LocateFixed size={18} />
          </button>
          <button title="Reset view" onClick={canvas.reset}>
            <Move size={17} />
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Clickable connector dots. Only ports on the visible face are shown; plugs and sockets that are
 * plugged together are hidden. Port colors are shown on request or while a
 * cable is being created.
 */
function PortTargets({
  components,
  defs,
  diagram,
  mounts,
  showColors,
  onPortClick,
}: {
  components: Placed[]
  defs: Map<string, ComponentDef>
  diagram: Diagram
  mounts: Mount[]
  showColors: boolean
  onPortClick: (placed: Placed, connector: Connector) => void
}) {
  return (
    <g className="editor-only" data-layer="port-targets">
      {components.flatMap((p) => {
        const def = defs.get(p.defId)
        if (!def) return []
        return def.connectors.flatMap((c) => {
          const occupied = portOccupied(diagram.cables, { componentId: p.id, connectorId: c.id })
          const endpoint = { componentId: p.id, connectorId: c.id }
          const plugged = mounts.some((m) => sameEndpoint(m.host, endpoint) || sameEndpoint(m.module, endpoint))
          if ((c.side ?? 'front') !== visibleSide(p, def) || plugged) return []
          const point = connectorPosition(p, def, c)
          const title = `${def.name} · ${c.label}${c.kind === 'gpio' ? ' · Digital / Analog' : ''}${occupied ? ' · Already wired' : ''}`
          return (
            <g key={`${p.id}/${c.id}`}>
              {showColors && (
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="6"
                  fill={kindColor(c.kind)}
                  stroke="white"
                  strokeWidth="2.2"
                  pointerEvents="none"
                />
              )}
              <circle
                className={`port-target${occupied ? ' occupied' : ''}`}
                cx={point.x}
                cy={point.y}
                r="12"
                fill="transparent"
                stroke="transparent"
                strokeWidth="2"
                onPointerDown={(e) => {
                  e.stopPropagation()
                  e.preventDefault()
                  onPortClick(p, c)
                }}
              >
                <title>{title}</title>
              </circle>
            </g>
          )
        })
      })}
    </g>
  )
}

function EmptyCanvasHint({ x, y }: Point) {
  return (
    <g className="editor-only" transform={`translate(${x},${y})`}>
      <circle r="55" fill="#e8f2f8" />
      <g transform="translate(-22 -22)">
        <path
          d="M5 5h39v39H5z M17 0v5 M34 0v5 M17 44v5 M34 44v5 M0 17h5 M0 34h5 M44 17h5 M44 34h5"
          fill="none"
          stroke="#6caacb"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <text y="100" textAnchor="middle" fontSize="21" fontWeight="700" fill="#43627b">
        Your canvas is ready
      </text>
      <text y="128" textAnchor="middle" fontSize="15" fill="#8095a6">
        Add a component from the left panel to begin
      </text>
    </g>
  )
}

function ColorLegend({
  showPorts,
  onShowPortsChange,
}: {
  showPorts: boolean
  onShowPortsChange: (show: boolean) => void
}) {
  return (
    <details className="canvas-legend">
      <summary>Color legend</summary>
      <div className="legend-content">
        <strong>Port types</strong>
        <div className="legend-grid">
          {CONNECTOR_KINDS.map((k) => (
            <span key={k.value}>
              <i style={{ background: k.color }} />
              {k.label}
            </span>
          ))}
        </div>
        <strong>Default Qwiic wires</strong>
        <div className="legend-wires">
          {WIRE_COLORS.map((color, i) => (
            <span key={color}>
              <i style={{ background: color }} />
              {WIRE_COLOR_NAMES[i]}
            </span>
          ))}
        </div>
        <label>
          <input type="checkbox" checked={showPorts} onChange={(e) => onShowPortsChange(e.target.checked)} /> Show port
          colors on boards
        </label>
      </div>
    </details>
  )
}
