import { Trash2 } from 'lucide-react'
import type { Annotation } from '../../core/annotations'
import { LabelSizeControl } from '../LabelSizeControl'

export function AnnotationProperties({
  annotation: a,
  onChange,
  onDelete,
}: {
  annotation: Annotation
  onChange: (annotation: Annotation) => void
  onDelete: () => void
}) {
  return (
    <>
      <h3>{a.kind === 'text' ? 'Text' : 'Arrow'}</h3>
      <p className="hint">
        {a.kind === 'text'
          ? 'Drag the text to position it.'
          : 'Drag the arrow to move it, or drag its end handles to point it.'}
      </p>

      {a.kind === 'text' ? (
        <>
          <label className="field-label">
            Text
            <textarea autoFocus value={a.text} rows={4} onChange={(e) => onChange({ ...a, text: e.target.value })} />
          </label>
          <LabelSizeControl key={a.id} size={a.fontSize} onChange={(fontSize) => onChange({ ...a, fontSize })} />
          <label className="annotation-option">
            <input
              type="checkbox"
              checked={a.background}
              onChange={(e) => onChange({ ...a, background: e.target.checked })}
            />{' '}
            White text background
          </label>
        </>
      ) : (
        <label className="field-label">
          Line width
          <input
            type="range"
            min="1"
            max="10"
            value={a.strokeWidth}
            onChange={(e) => onChange({ ...a, strokeWidth: Number(e.target.value) })}
          />
        </label>
      )}

      <label className="field-label">
        Color
        <input type="color" value={a.color} onChange={(e) => onChange({ ...a, color: e.target.value })} />
      </label>
      <button className="danger-button wide" onClick={onDelete}>
        <Trash2 size={16} /> Remove {a.kind}
      </button>
    </>
  )
}
