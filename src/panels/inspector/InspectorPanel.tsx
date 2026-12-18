/** Right sidebar frame. Shows "Properties" for a selection, otherwise the canvas overview. */
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

export function InspectorPanel({
  hasSelection,
  onClearSelection,
  children,
}: {
  hasSelection: boolean
  onClearSelection: () => void
  children: ReactNode
}) {
  return (
    <aside className="inspector-panel" aria-label="Drawing sidebar">
      <div className="inspector-header">
        <div>
          <h2>{hasSelection ? 'Properties' : 'Canvas overview'}</h2>
        </div>
        {hasSelection && (
          <button
            className="icon-button"
            title="Back to canvas overview"
            aria-label="Back to canvas overview"
            onClick={onClearSelection}
          >
            <X size={18} />
          </button>
        )}
      </div>
      <div className="inspector-body">{children}</div>
    </aside>
  )
}
