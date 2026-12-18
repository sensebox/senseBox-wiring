/** Draws a component: its cropped image, or simple fallback artwork when it has none. */
import { useId } from 'react'
import { sizeOf } from '../core/model'
import type { ComponentDef } from '../core/model'

export function BoardArtwork({ def }: { def: ComponentDef }) {
  const clipId = useId()
  const { w, h } = sizeOf(def)

  if (def.image && def.imageFrame) {
    const f = def.imageFrame
    return (
      <svg
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        viewBox={`${f.x} ${f.y} ${f.cropWidth} ${f.cropHeight}`}
        preserveAspectRatio="none"
        overflow="hidden"
      >
        {def.imageOutline && (
          <defs>
            <clipPath id={clipId}>
              <polygon points={def.imageOutline.map((p) => `${p.x},${p.y}`).join(' ')} />
            </clipPath>
          </defs>
        )}
        <image
          href={def.image}
          width={f.width}
          height={f.height}
          clipPath={def.imageOutline ? `url(#${clipId})` : undefined}
        >
          <title>{def.name}</title>
        </image>
      </svg>
    )
  }

  if (def.image) {
    return <image href={def.image} x={-w / 2} y={-h / 2} width={w} height={h} preserveAspectRatio="none" />
  }

  return (
    <g>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="6" fill={def.color} stroke="#12567a" strokeWidth="2" />
      <MountingHoles w={w} h={h} />
      {def.illustration === 'mcu' ? (
        <McuArtwork w={w} h={h} />
      ) : def.illustration === 'display' ? (
        <DisplayArtwork w={w} h={h} />
      ) : (
        <SensorArtwork w={w} h={h} />
      )}
      {def.connectors.map((c) => (
        <g key={c.id} transform={`translate(${(c.x - 0.5) * w} ${(c.y - 0.5) * h})`}>
          <rect x="-8" y="-11" width="16" height="22" rx="2" fill="#e6eff2" stroke="#8ba5ae" strokeWidth="1.5" />
          <rect x="-4" y="-7" width="8" height="14" rx="1" fill="#425f6f" />
        </g>
      ))}
    </g>
  )
}

type Size = { w: number; h: number }

function MountingHoles({ w, h }: Size) {
  const corners = [
    [0.08, 0.08],
    [0.92, 0.08],
    [0.08, 0.92],
    [0.92, 0.92],
  ]
  return (
    <>
      {corners.map(([x, y], i) => (
        <g key={i}>
          <circle cx={(x - 0.5) * w} cy={(y - 0.5) * h} r={Math.min(5, w * 0.045)} fill="#d5e8df" />
          <circle cx={(x - 0.5) * w} cy={(y - 0.5) * h} r={Math.min(3, w * 0.025)} fill="#336584" />
        </g>
      ))}
    </>
  )
}

function McuArtwork({ w, h }: Size) {
  return (
    <>
      <rect
        x={-w * 0.31}
        y={-h * 0.35}
        width={w * 0.62}
        height={h * 0.17}
        rx="4"
        fill="#1b3549"
        stroke="#7396aa"
        strokeWidth="2"
      />
      <rect x={-w * 0.26} y={-h * 0.33} width={w * 0.52} height={h * 0.12} rx="2" fill="#a0aeb1" />
      <rect
        x={-w * 0.29}
        y={-h * 0.08}
        width={w * 0.58}
        height={h * 0.37}
        rx="6"
        fill="#112a3d"
        stroke="#4d99a9"
        strokeWidth="2"
      />
      {Array.from({ length: 7 }, (_, i) => {
        const y = -h * 0.05 + i * h * 0.046
        return (
          <path
            key={i}
            d={`M ${-w * 0.3} ${y} h -${w * 0.065} M ${w * 0.3} ${y} h ${w * 0.065}`}
            stroke="#bdc8c3"
            strokeWidth="2"
          />
        )
      })}
      <text y={h * 0.06} textAnchor="middle" fill="#c6e9f3" fontSize={Math.min(15, w * 0.1)} fontWeight="700">
        ESP32
      </text>
      <text y={h * 0.38} textAnchor="middle" fill="#e6f6ff" fontSize={Math.min(15, w * 0.095)} fontWeight="700">
        senseBox
      </text>
    </>
  )
}

function DisplayArtwork({ w, h }: Size) {
  return (
    <>
      <rect
        x={-w * 0.39}
        y={-h * 0.36}
        width={w * 0.78}
        height={h * 0.72}
        rx="4"
        fill="#111e2b"
        stroke="#98bed2"
        strokeWidth="2"
      />
      <rect x={-w * 0.35} y={-h * 0.31} width={w * 0.7} height={h * 0.61} fill="#0b354e" />
      <path
        d={`M ${-w * 0.23} ${h * 0.04} q ${w * 0.1} ${-h * 0.3} ${w * 0.21} 0 t ${w * 0.22} 0`}
        fill="none"
        stroke="#72d3f4"
        strokeWidth="2.2"
      />
      <text y={h * 0.2} textAnchor="middle" fill="#c1eaff" fontSize={Math.min(12, w * 0.085)}>
        OLED 128×64
      </text>
    </>
  )
}

function SensorArtwork({ w, h }: Size) {
  return (
    <>
      <rect
        x={-w * 0.2}
        y={-h * 0.19}
        width={w * 0.4}
        height={h * 0.38}
        rx="5"
        fill="#152f43"
        stroke="#9ed2dc"
        strokeWidth="2"
      />
      <circle cx="0" cy="0" r={Math.min(w, h) * 0.09} fill="#a4bac5" />
      {Array.from({ length: 4 }, (_, i) => {
        const x = -w * 0.2 + i * w * 0.135
        return (
          <path
            key={i}
            d={`M ${x} ${-h * 0.2} v ${-h * 0.1} M ${x} ${h * 0.2} v ${h * 0.1}`}
            stroke="#b3cad0"
            strokeWidth="2"
          />
        )
      })}
    </>
  )
}
