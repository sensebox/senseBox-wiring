import { Trash2 } from 'lucide-react'
import type { ComponentDef, Diagram } from '../../core/model'

export function CanvasOverview({
  diagram,
  defs,
  onSelect,
  onDelete,
}: {
  diagram: Diagram
  defs: Map<string, ComponentDef>
  onSelect: (componentId: string) => void
  onDelete: (componentId: string) => void
}) {
  return (
    <>
      <p className="hint">Select a component, cable or annotation to edit its properties.</p>
      <dl className="overview-counts">
        <div>
          <dt>Components</dt>
          <dd>{diagram.components.length}</dd>
        </div>
        <div>
          <dt>Cables</dt>
          <dd>{diagram.cables.length}</dd>
        </div>
        <div>
          <dt>Annotations</dt>
          <dd>{diagram.annotations?.length ?? 0}</dd>
        </div>
      </dl>

      <div className="section-title">Components on canvas</div>
      {diagram.components.length ? (
        <ul className="overview-components">
          {diagram.components.map((p) => {
            const def = defs.get(p.defId)
            const name = p.label ?? def?.name ?? p.defId
            return (
              <li key={p.id}>
                <button className="overview-component-select" onClick={() => onSelect(p.id)}>
                  <span>{name}</span>
                  <small>{def?.name ?? 'Unknown component'}</small>
                </button>
                <button
                  className="overview-component-delete"
                  title={`Delete ${name}`}
                  aria-label={`Delete ${name}`}
                  onClick={() => onDelete(p.id)}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="hint">Your canvas is empty. Add a component from the library to start a drawing.</p>
      )}
    </>
  )
}
