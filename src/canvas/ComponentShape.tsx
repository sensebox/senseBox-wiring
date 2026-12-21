/** A placed component on the canvas: artwork, selection outline and caption. */
import { useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { componentFace, labelSizeOf, sizeOf, visibleSide } from '../core/model'
import type { ComponentDef, Placed, Point } from '../core/model'
import { BoardArtwork } from './BoardArtwork'

export function ComponentShape({
  placed: p,
  def,
  selected,
  onPointerDown,
  onLabelPointerDown,
}: {
  placed: Placed
  def: ComponentDef
  selected: boolean
  onPointerDown: (e: PointerEvent<SVGGElement>) => void
  /** Dragging the caption moves only the caption. */
  onLabelPointerDown: (e: PointerEvent<SVGGElement>) => void
}) {
  const { w, h } = sizeOf(def)
  const fontSize = labelSizeOf(p)
  return (
    <g
      className="placed"
      data-component-id={p.id}
      transform={`translate(${p.x} ${p.y}) rotate(${p.rotation})`}
      onPointerDown={onPointerDown}
    >
      {selected && (
        <rect
          className="editor-only"
          x={-w / 2 - 9}
          y={-h / 2 - 9}
          width={w + 18}
          height={h + 18}
          rx="10"
          fill="none"
          stroke="#00b4e4"
          strokeDasharray="7 5"
          strokeWidth="2"
          pointerEvents="none"
        />
      )}
      <BoardArtwork def={componentFace(def, visibleSide(p, def))} />
      {!p.labelHidden && (
        <BoardLabel
          label={p.label ?? def.name}
          y={h / 2 + 12 + fontSize / 2}
          rotation={p.rotation}
          offset={p.labelOffset}
          fontSize={fontSize}
          onPointerDown={onLabelPointerDown}
        />
      )}
    </g>
  )
}

/**
 * Caption with a white background fitted to the text. Always upright. By default it sits below
 * the board; `offset` moves it in screen directions (applied after undoing the board rotation).
 */
function BoardLabel({
  label,
  y,
  rotation,
  offset,
  fontSize,
  onPointerDown,
}: {
  label: string
  y: number
  rotation: number
  offset?: Point
  fontSize: number
  onPointerDown: (e: PointerEvent<SVGGElement>) => void
}) {
  const textRef = useRef<SVGTextElement>(null)
  const [width, setWidth] = useState(Math.max(20, label.length * fontSize * 0.62))

  useLayoutEffect(() => {
    let active = true
    const measure = () => {
      if (active && textRef.current) setWidth(textRef.current.getComputedTextLength())
    }
    measure()
    // Measure again once the web font is loaded.
    void document.fonts.load(`700 ${fontSize}px BrixSlab`).then(measure)
    return () => {
      active = false
    }
  }, [label, fontSize])

  return (
    <g
      className="board-label"
      transform={`translate(0 ${y}) rotate(${-rotation}) translate(${offset?.x ?? 0} ${offset?.y ?? 0})`}
      onPointerDown={onPointerDown}
    >
      <rect
        x={-width / 2 - 9}
        y={-(fontSize + 12) / 2}
        width={width + 18}
        height={fontSize + 12}
        rx="5"
        fill="#ffffff"
        stroke="#d5dfe6"
        strokeWidth="1"
      />
      <text
        ref={textRef}
        className="board-caption"
        y="1"
        dominantBaseline="middle"
        textAnchor="middle"
        fontFamily="BrixSlab, Georgia, serif"
        fontSize={fontSize}
        fontWeight="700"
        fill="#29352b"
      >
        {label}
      </text>
    </g>
  )
}
