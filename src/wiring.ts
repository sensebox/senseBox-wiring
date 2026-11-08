type Point = { x: number; y: number }

export const wireColors = ['#202124', '#e53935', '#36a852', '#f4ce32'] as const

export const powerWireColors = ['#202124', '#e53935'] as const
export function cableWireColors(wires:unknown, power=false):readonly string[] {
  return Array.isArray(wires)&&wires.length>=1&&wires.length<=8&&wires.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)) ? wires : power ? powerWireColors : wireColors
}

/** Offset each conductor along the curve normal, centered as a bundle. */
export function cableGeometry(from: Point, to: Point, a: Point, b: Point, straight = false, colors:readonly string[] = wireColors) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  if (straight) {
    const normal = distance ? { x: -(to.y-from.y)/distance, y: (to.x-from.x)/distance } : { x: 0, y: 1 }
    return {
      center: `M ${from.x} ${from.y} L ${to.x} ${to.y}`,
      wires: colors.map((color,index)=>{
        const offset=(index-(colors.length-1)/2)*3.2,dx=normal.x*offset,dy=normal.y*offset
        return {color,path:`M ${from.x+dx} ${from.y+dy} L ${to.x+dx} ${to.y+dy}`}
      }),
    }
  }
  const handle = Math.max(45, Math.min(200, distance * .48))
  const p = { x: from.x + a.x * handle, y: from.y + a.y * handle }
  const q = { x: to.x + b.x * handle, y: to.y + b.y * handle }
  const center = `M ${from.x} ${from.y} C ${p.x} ${p.y}, ${q.x} ${q.y}, ${to.x} ${to.y}`
  const samples: { point: Point; normal: Point }[] = []
  let normal = { x: -a.y, y: a.x }
  for (let i = 0; i <= 96; i++) {
    const t = i / 96, u = 1 - t
    const point = {
      x: u*u*u*from.x + 3*u*u*t*p.x + 3*u*t*t*q.x + t*t*t*to.x,
      y: u*u*u*from.y + 3*u*u*t*p.y + 3*u*t*t*q.y + t*t*t*to.y,
    }
    const dx = 3*u*u*(p.x-from.x) + 6*u*t*(q.x-p.x) + 3*t*t*(to.x-q.x)
    const dy = 3*u*u*(p.y-from.y) + 6*u*t*(q.y-p.y) + 3*t*t*(to.y-q.y)
    const length = Math.hypot(dx, dy)
    if (length > .0001) normal = { x: -dy/length, y: dx/length }
    samples.push({ point, normal })
  }
  const wires = colors.map((color, index) => {
    const offset = (index - (colors.length-1)/2) * 3.2
    const path = samples.map(({ point, normal }, i) =>
      `${i ? 'L' : 'M'} ${(point.x + normal.x * offset).toFixed(3)} ${(point.y + normal.y * offset).toFixed(3)}`
    ).join(' ')
    return { color, path }
  })
  return { center, wires }
}
