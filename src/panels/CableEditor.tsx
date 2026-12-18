/** Wire count, colors and order of one cable. */
import { ArrowUpRight, Trash2 } from 'lucide-react'
import { cableWireColors, MAX_WIRES, POWER_WIRE_COLORS, WIRE_COLORS } from '../core/wiring'

export function CableEditor({
  wires,
  power,
  onChange,
}: {
  wires?: string[]
  power: boolean
  /** undefined restores the default colors. */
  onChange: (wires: string[] | undefined) => void
}) {
  const colors = cableWireColors(wires, power)
  const customized = wires !== undefined

  const setCount = (count: number) =>
    onChange(Array.from({ length: count }, (_, i) => colors[i] ?? WIRE_COLORS[i % WIRE_COLORS.length]))
  const setColor = (index: number, color: string) => onChange(colors.map((c, i) => (i === index ? color : c)))
  const moveEarlier = (index: number) => {
    const next = [...colors]
    ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
    onChange(next)
  }
  const remove = (index: number) => onChange(colors.filter((_, i) => i !== index))

  return (
    <section className="cable-wire-editor">
      <h4>Cable wires</h4>
      <label className="annotation-option">
        <input
          type="checkbox"
          checked={customized}
          onChange={(e) => onChange(e.target.checked ? [...colors] : undefined)}
        />{' '}
        Customize wires
      </label>

      {!customized ? (
        <p className="hint">{power ? 'Power: black and red.' : 'Default: black, red, green and yellow.'}</p>
      ) : (
        <>
          <label className="field-label">
            Preset
            <select
              aria-label="Cable wire preset"
              value="custom"
              onChange={(e) => {
                if (e.target.value === 'power') onChange([...POWER_WIRE_COLORS])
                else if (e.target.value === 'qwiic') onChange([...WIRE_COLORS])
              }}
            >
              <option value="custom">Custom configuration</option>
              <option value="power">Power · black / red</option>
              <option value="qwiic">Qwiic · black / red / green / yellow</option>
            </select>
          </label>
          <label className="field-label">
            Number of wires
            <select
              aria-label="Number of wires"
              value={colors.length}
              onChange={(e) => setCount(Number(e.target.value))}
            >
              {Array.from({ length: MAX_WIRES }, (_, i) => (
                <option key={i + 1}>{i + 1}</option>
              ))}
            </select>
          </label>
          <div className="wire-color-list">
            {colors.map((color, i) => (
              <div key={i}>
                <span>Wire {i + 1}</span>
                <input
                  type="color"
                  aria-label={`Wire ${i + 1} color`}
                  value={color}
                  onChange={(e) => setColor(i, e.target.value)}
                />
                <button
                  className="icon-button"
                  title="Move wire earlier"
                  aria-label={`Move wire ${i + 1} earlier`}
                  disabled={i === 0}
                  onClick={() => moveEarlier(i)}
                >
                  <ArrowUpRight size={15} />
                </button>
                <button
                  className="icon-button"
                  aria-label={`Remove wire ${i + 1}`}
                  disabled={colors.length === 1}
                  onClick={() => remove(i)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
          <p className="hint">
            Wire order controls their order across the cable. Turn off customization to restore the default.
          </p>
        </>
      )}
    </section>
  )
}
