/** Number field plus slider for a text size; the field accepts free typing until blur. */
import { useEffect, useState } from 'react'
import { clamp, LABEL_SIZE } from '../core/model'

const { min, max } = LABEL_SIZE

export function LabelSizeControl({ size, onChange }: { size: number; onChange: (size: number) => void }) {
  const [draft, setDraft] = useState(String(size))
  useEffect(() => setDraft(String(size)), [size])

  const finish = () => {
    const number = Number(draft)
    const next = draft.trim() && Number.isFinite(number) ? clamp(Math.round(number), min, max) : size
    setDraft(String(next))
    if (next !== size) onChange(next)
  }

  return (
    <div className="label-size-control">
      <label className="field-label">
        Label size (px)
        <input
          type="number"
          min={min}
          max={max}
          step="1"
          value={draft}
          onChange={(e) => {
            const number = e.target.valueAsNumber
            setDraft(e.target.value)
            if (Number.isFinite(number) && number >= min && number <= max && number !== size) onChange(number)
          }}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      </label>
      <input
        aria-label="Adjust label size"
        type="range"
        min={min}
        max={max}
        step="1"
        value={size}
        onChange={(e) => {
          const next = Number(e.target.value)
          setDraft(String(next))
          onChange(next)
        }}
      />
    </div>
  )
}
