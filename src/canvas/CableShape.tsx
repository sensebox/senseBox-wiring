/** A cable drawn as several parallel colored wires. */
import type { PointerEvent } from 'react'
import type { Connector, Point } from '../core/model'
import { cableGeometry, cableWireColors, WIRE_SPACING } from '../core/wiring'
import type { Cable } from '../core/model'

/** Where a cable end is attached, as computed by the canvas. */
export type CableEnd = { point: Point; direction: Point; connector: Connector }

export const isPowerCable = (a: CableEnd, b: CableEnd) => a.connector.kind === 'power' || b.connector.kind === 'power'

export function CableShape({
  cable,
  from,
  to,
  selected,
  onPointerDown,
}: {
  cable: Cable
  from: CableEnd
  to: CableEnd
  selected: boolean
  onPointerDown: (e: PointerEvent<SVGGElement>) => void
}) {
  const colors = cableWireColors(cable.wires, isPowerCable(from, to))
  const geometry = cableGeometry(from.point, to.point, from.direction, to.direction, cable.straight, colors)
  const bundleWidth = colors.length * WIRE_SPACING
  return (
    <g className="cable" onPointerDown={onPointerDown}>
      {/* Wide invisible path makes the cable easy to click. */}
      <path
        d={geometry.center}
        stroke="transparent"
        strokeWidth={Math.max(24, bundleWidth + 8)}
        fill="none"
        cursor="pointer"
      />
      {selected && (
        <path
          className="editor-only"
          d={geometry.center}
          stroke="#00b4e4"
          strokeWidth={bundleWidth + 5}
          opacity=".3"
          fill="none"
          strokeLinecap="round"
          pointerEvents="none"
        />
      )}
      <g filter="url(#cable-shadow)" pointerEvents="none">
        {geometry.wires.map((w, i) => (
          <path
            key={i}
            data-wire-color={w.color}
            d={w.path}
            stroke={w.color}
            strokeWidth="2.6"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </g>
    </g>
  )
}
