/** Left sidebar: the component library with search, category filter and import. */
import { useRef, useState } from 'react'
import { Layers3, PlugZap, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { BoardArtwork } from '../canvas/BoardArtwork'
import { COMPONENT_DRAG_TYPE } from '../canvas/Canvas'
import { CATEGORIES, sizeOf } from '../core/model'
import type { ComponentDef } from '../core/model'

export function LibraryPanel(props: {
  components: ComponentDef[]
  search: string
  onSearchChange: (search: string) => void
  mobileOpen: boolean
  onClose: () => void
  onAdd: (defId: string) => void
  onCreateComponent: () => void
  onImportComponent: (file: File) => void
  /** Explains what deleting a custom component affects, shown before confirming. */
  deleteWarning: (def: ComponentDef) => string
  onDeleteComponent: (defId: string) => void
}) {
  const { search } = props
  const [category, setCategory] = useState('all')
  const [deleting, setDeleting] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const visible = props.components.filter(
    (d) =>
      (category === 'all' || d.category === category) &&
      `${d.name} ${d.id}`.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <aside className={`library-panel ${props.mobileOpen ? 'mobile-open' : ''}`}>
      <div className="sidebar-heading">
        <div>
          <h2>Components</h2>
        </div>
        <button
          className="icon-button mobile-menu"
          title="Close library"
          aria-label="Close library"
          onClick={props.onClose}
        >
          <X size={18} />
        </button>
      </div>

      <div className="tab-switch">
        <button className="active">
          <Layers3 size={15} /> Library
        </button>
        <button onClick={props.onCreateComponent}>
          <Plus size={15} /> Add your own
        </button>
      </div>

      <div className="component-import">
        <button className="quiet-button wide" onClick={() => fileInput.current?.click()}>
          <Upload size={15} /> Import component
        </button>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept=".zip,.json,application/zip,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) props.onImportComponent(file)
          }}
        />
      </div>

      <label className="search-field">
        <Search size={17} />
        <input
          placeholder="Search components..."
          value={search}
          onChange={(e) => props.onSearchChange(e.target.value)}
        />
        {search && (
          <button aria-label="Clear search" onClick={() => props.onSearchChange('')}>
            <X size={14} />
          </button>
        )}
      </label>

      <label className="category-filter">
        <span>Show</span>
        <select aria-label="Component category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All components</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      <div className="component-list">
        {visible.map((d) => (
          <div className="library-item" key={d.id}>
            <div className="library-item-row">
              <LibraryCard def={d} onAdd={() => props.onAdd(d.id)} />
              {d.custom && (
                <button
                  className="library-delete"
                  title={`Delete ${d.name}`}
                  aria-label={`Delete ${d.name}`}
                  onClick={() => setDeleting(d.id)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            {deleting === d.id && (
              <div className="library-delete-confirm" role="alertdialog" aria-label={`Delete ${d.name}?`}>
                <strong>Delete “{d.name}” from this browser?</strong>
                <span>{props.deleteWarning(d)}</span>
                <div>
                  <button
                    className="danger-button"
                    onClick={() => {
                      props.onDeleteComponent(d.id)
                      setDeleting(null)
                    }}
                  >
                    Delete component
                  </button>
                  <button className="quiet-button" onClick={() => setDeleting(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
        {!visible.length && <p className="empty-small">No components found.</p>}
      </div>

      <div className="sidebar-bottom">
        <PlugZap size={16} />
        <span>Click to add or drag onto canvas</span>
      </div>
    </aside>
  )
}

function LibraryCard({ def, onAdd }: { def: ComponentDef; onAdd: () => void }) {
  const { w, h } = sizeOf(def)
  const thumbnailScale = Math.min(110 / w, 102 / h, 1.1)
  const connectors = def.connectors.length
  return (
    <button
      className="library-card"
      title="Click to add or drag onto the canvas"
      onClick={onAdd}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(COMPONENT_DRAG_TYPE, def.id)
        e.dataTransfer.effectAllowed = 'copy'
      }}
    >
      <div className="thumb">
        <svg viewBox="-65 -67 130 134">
          <g transform={`scale(${thumbnailScale})`}>
            <BoardArtwork def={def} />
          </g>
        </svg>
      </div>
      <div className="lib-meta">
        <strong>{def.name}</strong>
        <span className="library-dimensions">
          {def.width} × {def.height} mm
        </span>
        <small>
          {connectors} {connectors === 1 ? 'connector' : 'connectors'}
          {def.custom ? ' · Custom' : ''}
        </small>
      </div>
      <Plus size={18} className="add-icon" />
    </button>
  )
}
