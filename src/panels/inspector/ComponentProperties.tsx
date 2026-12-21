import { Download, Pencil, PlugZap, RotateCcw, RotateCw, Trash2 } from 'lucide-react'
import { kindColor, kindLabel, labelSizeOf, visibleSide } from '../../core/model'
import type { BoardSide, ComponentDef, Placed } from '../../core/model'
import { plugConnector } from '../../core/mounting'
import { LabelSizeControl } from '../LabelSizeControl'

export function ComponentProperties({
  placed,
  def,
  mounted,
  isWired,
  onChange,
  onSideChange,
  onToggleMount,
  onDownload,
  onEdit,
  onDelete,
}: {
  placed: Placed
  def: ComponentDef
  /** Whether this component is plugged into a socket. */
  mounted: boolean
  isWired: (connectorId: string) => boolean
  onChange: (patch: Partial<Placed>) => void
  onSideChange: (side: BoardSide) => void
  onToggleMount: () => void
  onDownload: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const plug = plugConnector(def)
  return (
    <>
      <div className="selected-title">
        <span className="type-tag">{def.category.toUpperCase()}</span>
        <h3>{def.name}</h3>
        <details className="component-about">
          <summary>About this component</summary>
          <p>{def.description ?? 'Electronic component'}</p>
        </details>
      </div>
      <div className="inspector-sep" />

      {plug && (
        <>
          <button className="outline-button wide" onClick={onToggleMount}>
            <PlugZap size={16} />
            {mounted ? 'Unplug' : `Plug into ${kindLabel(plug.kind)} socket`}
          </button>
          <p className="hint">
            {mounted
              ? 'Plugged in: moves and rotates with the board it is plugged into.'
              : 'Or click its plug and then a specific socket to choose where it goes.'}
          </p>
        </>
      )}

      <label className="field-label">
        Display label
        <input value={placed.label ?? def.name} onChange={(e) => onChange({ label: e.target.value })} />
      </label>
      <label className="annotation-option">
        <input
          type="checkbox"
          checked={!placed.labelHidden}
          onChange={(e) => onChange({ labelHidden: e.target.checked ? undefined : true })}
        />{' '}
        Show label
      </label>
      {!placed.labelHidden && (
        <>
          <LabelSizeControl
            key={placed.id}
            size={labelSizeOf(placed)}
            onChange={(labelSize) => onChange({ labelSize })}
          />
          <p className="hint">Drag the label on the canvas to move it.</p>
          {placed.labelOffset && (
            <button className="quiet-button wide" onClick={() => onChange({ labelOffset: undefined })}>
              <RotateCcw size={15} /> Reset label position
            </button>
          )}
        </>
      )}

      <details className="property-details">
        <summary>Position &amp; dimensions</summary>
        <div className="prop-grid">
          <label className="field-label">
            X position
            <input
              type="number"
              step="1"
              value={Math.round(placed.x)}
              onChange={(e) => onChange({ x: Number(e.target.value) })}
            />
          </label>
          <label className="field-label">
            Y position
            <input
              type="number"
              step="1"
              value={Math.round(placed.y)}
              onChange={(e) => onChange({ y: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="prop-grid">
          <label className="field-label">
            Width <span>(mm)</span>
            <input value={def.width} readOnly />
          </label>
          <label className="field-label">
            Height <span>(mm)</span>
            <input value={def.height} readOnly />
          </label>
        </div>
      </details>
      <button className="outline-button wide" onClick={() => onChange({ rotation: (placed.rotation + 90) % 360 })}>
        <RotateCw size={16} /> Rotate 90° <span className="button-detail">{placed.rotation}°</span>
      </button>

      {def.back?.image && (
        <>
          <div className="inspector-sep" />
          <label className="field-label">
            Board view
            <select
              aria-label="Board view"
              value={visibleSide(placed, def)}
              onChange={(e) => onSideChange(e.target.value as BoardSide)}
            >
              <option value="front">Front</option>
              <option value="back">Back</option>
            </select>
          </label>
          <p className="hint">
            Only ports on the visible face can be selected. Existing cables on the opposite face stay connected at
            mirrored positions.
          </p>
        </>
      )}

      <div className="inspector-sep" />
      <div className="section-title">
        <span>Connectors</span>
        <span className="count-chip">{def.connectors.length}</span>
      </div>
      <div className="ports-list">
        {def.connectors.map((c) => {
          const wired = isWired(c.id)
          return (
            <div className="port-row" key={c.id}>
              <div className="port-dot" style={{ background: kindColor(c.kind) }} />
              <div>
                <strong>{c.label}</strong>
                <small>
                  {c.kind === 'gpio' ? 'DIGITAL / ANALOG' : c.kind.toUpperCase()}
                  {c.standard ? ` · ${c.standard}` : ''}
                  {def.back ? ` · ${c.side ?? 'front'}` : ''}
                </small>
              </div>
              <span className={`port-state ${wired ? 'connected' : ''}`}>{wired ? 'Wired' : 'Open'}</span>
            </div>
          )
        })}
      </div>

      <button className="outline-button wide" onClick={onDownload}>
        <Download size={15} /> Download component
      </button>
      {def.custom && (
        <button className="outline-button wide" onClick={onEdit}>
          <Pencil size={15} /> Edit component
        </button>
      )}
      <div className="inspector-sep" />
      <button className="danger-button wide" onClick={onDelete}>
        <Trash2 size={16} /> Remove from canvas
      </button>
    </>
  )
}
