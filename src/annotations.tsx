import type { PointerEvent } from 'react'

import type { Annotation } from './annotationModel'

export function AnnotationShape({ annotation: a, selected, onMove }: {
  annotation: Annotation; selected: boolean;
  onMove: (event: PointerEvent<SVGElement>, handle?: 'start' | 'end') => void
}) {
  if (a.kind === 'arrow') {
    const angle = Math.atan2(a.y2 - a.y, a.x2 - a.x), length = Math.max(12, a.strokeWidth * 4)
    const points = `${a.x2},${a.y2} ${a.x2-length*Math.cos(angle-.45)},${a.y2-length*Math.sin(angle-.45)} ${a.x2-length*Math.cos(angle+.45)},${a.y2-length*Math.sin(angle+.45)}`
    return <g className="canvas-annotation" data-annotation-id={a.id} onPointerDown={e=>onMove(e)}>
      <line className="editor-only" x1={a.x} y1={a.y} x2={a.x2} y2={a.y2} stroke={selected?'#00b4e4':'transparent'} strokeOpacity={selected?.25:1} strokeWidth={18}/>
      <line x1={a.x} y1={a.y} x2={a.x2} y2={a.y2} stroke={a.color} strokeWidth={a.strokeWidth} strokeLinecap="round"/>
      <polygon points={points} fill={a.color}/>
      {selected&&(['start','end'] as const).map(handle=><circle className="editor-only arrow-handle" key={handle} cx={handle==='start'?a.x:a.x2} cy={handle==='start'?a.y:a.y2} r="7" fill="white" stroke="#00b4e4" strokeWidth="2" onPointerDown={e=>onMove(e,handle)}/>)}
    </g>
  }
  const lines = a.text.split('\n'), lineHeight = a.fontSize * 1.4
  // The SVG text stroke provides a fitted white halo without an estimated text width.
  return <g className="canvas-annotation" data-annotation-id={a.id} transform={`translate(${a.x} ${a.y})`} onPointerDown={e=>onMove(e)}>
    <text fontFamily="BrixSlab, Georgia, serif" fontWeight="700" fontSize={a.fontSize} fill={a.color} stroke={a.background?'white':'none'} strokeWidth="6" strokeLinejoin="round" paintOrder="stroke" style={{whiteSpace:'pre'}}>
      {lines.map((line,i)=><tspan key={i} x="0" dy={i?lineHeight:0}>{line||'\u00a0'}</tspan>)}
    </text>
    {selected&&<line className="editor-only" x1="0" y1="5" x2="32" y2="5" stroke="#00b4e4" strokeWidth="2"/>}
  </g>
}
