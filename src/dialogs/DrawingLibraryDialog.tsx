/** "My drawings": create, open, rename, duplicate and delete drawings saved in this browser. */
import { useEffect, useRef, useState } from 'react'
import { Copy, Plus, Trash2, X } from 'lucide-react'
import type { Drawing, DrawingLibrary } from '../core/drawingLibrary'

type Props = {
  library: DrawingLibrary
  onClose: () => void
  onOpen: (id: string) => void
  onCreate: (title: string) => void
  onRename: (id: string, title: string) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
}

export function DrawingLibraryDialog(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.showModal()
    return () => previous?.focus()
  }, [])

  const newestFirst = [...props.library.drawings].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  return (
    <dialog
      ref={dialog}
      className="drawing-library"
      aria-labelledby="drawings-title"
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault()
        props.onClose()
      }}
    >
      <header>
        <div>
          <h2 id="drawings-title">My drawings</h2>
          <p>Saved in this browser on this device. Export JSON for a backup.</p>
        </div>
        <button className="icon-button" aria-label="Close drawing library" onClick={props.onClose}>
          <X size={20} />
        </button>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          props.onCreate(title.trim() || 'Untitled circuit')
        }}
      >
        <input
          autoFocus
          aria-label="New drawing name"
          placeholder="Name your new circuit…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className="primary-button" type="submit">
          <Plus size={16} /> New drawing
        </button>
      </form>

      <div className="drawing-list">
        {newestFirst.map((d) => (
          <DrawingRow
            key={d.id}
            drawing={d}
            current={d.id === props.library.activeId}
            confirmingDelete={deleting === d.id}
            onConfirmDelete={(confirming) => setDeleting(confirming ? d.id : null)}
            {...props}
          />
        ))}
      </div>
    </dialog>
  )
}

function DrawingRow({
  drawing: d,
  current,
  confirmingDelete,
  onConfirmDelete,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
}: Props & {
  drawing: Drawing
  current: boolean
  confirmingDelete: boolean
  onConfirmDelete: (confirming: boolean) => void
}) {
  const { title } = d.diagram
  return (
    <article data-drawing-id={d.id} className={current ? 'current' : ''}>
      <div className="drawing-details">
        <input
          aria-label={`Rename ${title}`}
          key={`${d.id}-${title}`}
          defaultValue={title}
          onBlur={(e) => {
            const name = e.target.value.trim()
            if (name && name !== title) onRename(d.id, name)
            else e.target.value = title
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
        <p>
          {d.diagram.components.length} components · {d.diagram.cables.length} cables ·{' '}
          {new Date(d.updatedAt).toLocaleString()}
          {current ? ' · Current drawing' : ''}
        </p>
      </div>
      <div className="drawing-actions">
        <button className="outline-button" onClick={() => onOpen(d.id)}>
          Open
        </button>
        <button className="icon-button" aria-label={`Duplicate ${title}`} onClick={() => onDuplicate(d.id)}>
          <Copy size={17} />
        </button>
        <button className="icon-button" aria-label={`Delete ${title}`} onClick={() => onConfirmDelete(true)}>
          <Trash2 size={17} />
        </button>
      </div>
      {confirmingDelete && (
        <div className="drawing-delete">
          <span>Delete “{title}” from this device?</span>
          <button
            className="danger-button"
            onClick={() => {
              onDelete(d.id)
              onConfirmDelete(false)
            }}
          >
            Delete drawing
          </button>
          <button className="quiet-button" onClick={() => onConfirmDelete(false)}>
            Cancel
          </button>
        </div>
      )}
    </article>
  )
}
