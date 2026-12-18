/** Text and arrow annotations on the canvas. */
import type { PointerEvent } from 'react'
import type { Annotation, ArrowHandle } from '../core/annotations'

const SELECTION_COLOR = '#00b4e4'

export function AnnotationShape({
  annotation: a,
  selected,
  onPointerDown,
}: {
  annotation: Annotation
  selected: boolean
  onPointerDown: (event: PointerEvent<SVGElement>, handle?: ArrowHandle) => void
}) {
  if (a.kind === 'arrow') {
    const angle = Math.atan2(a.y2 - a.y, a.x2 - a.x)
    const headLength = Math.max(12, a.strokeWidth * 4)
    const corner = (offset: number) =>
      `${a.x2 - headLength * Math.cos(angle + offset)},${a.y2 - headLength * Math.sin(angle + offset)}`
    const head = `${a.x2},${a.y2} ${corner(-0.45)} ${corner(0.45)}`
    return (
      <g className="canvas-annotation" data-annotation-id={a.id} onPointerDown={(e) => onPointerDown(e)}>
        {/* Wide line for easier clicking; tinted when selected. */}
        <line
          className="editor-only"
          x1={a.x}
          y1={a.y}
          x2={a.x2}
          y2={a.y2}
          stroke={selected ? SELECTION_COLOR : 'transparent'}
          strokeOpacity={selected ? 0.25 : 1}
          strokeWidth={18}
        />
        <line
          x1={a.x}
          y1={a.y}
          x2={a.x2}
          y2={a.y2}
          stroke={a.color}
          strokeWidth={a.strokeWidth}
          strokeLinecap="round"
        />
        <polygon points={head} fill={a.color} />
        {selected &&
          (['start', 'end'] as const).map((handle) => (
            <circle
              key={handle}
              className="editor-only arrow-handle"
              cx={handle === 'start' ? a.x : a.x2}
              cy={handle === 'start' ? a.y : a.y2}
              r="7"
              fill="white"
              stroke={SELECTION_COLOR}
              strokeWidth="2"
              onPointerDown={(e) => onPointerDown(e, handle)}
            />
          ))}
      </g>
    )
  }

  const lineHeight = a.fontSize * 1.4
  return (
    <g
      className="canvas-annotation"
      data-annotation-id={a.id}
      transform={`translate(${a.x} ${a.y})`}
      onPointerDown={(e) => onPointerDown(e)}
    >
      {/* The white text stroke gives a fitted background without measuring the text. */}
      <text
        fontFamily="BrixSlab, Georgia, serif"
        fontWeight="700"
        fontSize={a.fontSize}
        fill={a.color}
        stroke={a.background ? 'white' : 'none'}
        strokeWidth="6"
        strokeLinejoin="round"
        paintOrder="stroke"
        style={{ whiteSpace: 'pre' }}
      >
        {a.text.split('\n').map((line, i) => (
          <tspan key={i} x="0" dy={i ? lineHeight : 0}>
            {line || '\u00a0'}
          </tspan>
        ))}
      </text>
      {selected && (
        <line className="editor-only" x1="0" y1="5" x2="32" y2="5" stroke={SELECTION_COLOR} strokeWidth="2" />
      )}
    </g>
  )
}
