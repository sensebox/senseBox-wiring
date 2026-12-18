import { Trash2, Waypoints } from 'lucide-react'
import type { Cable } from '../../core/model'
import { CableEditor } from '../CableEditor'

/** Display names of one cable end. */
export type CableEndInfo = { component: string; connector: string }

export function CableProperties({
  cable,
  ends,
  power,
  onChange,
  onDelete,
}: {
  cable: Cable
  ends: [CableEndInfo, CableEndInfo]
  power: boolean
  onChange: (patch: Partial<Cable>) => void
  onDelete: () => void
}) {
  return (
    <>
      <div className="cable-preview">
        <Waypoints size={30} />
      </div>
      <span className="type-tag">CABLE</span>
      <h3>Wiring connection</h3>
      <p className="hint">
        Choose the wires below. Cable paths follow components when moved or rotated. Use the opposite port of a module
        to continue a chain.
      </p>
      <div className="inspector-sep" />
      {ends.map((end, i) => (
        <div className="endpoint-row" key={i}>
          <span>{i ? 'To' : 'From'}</span>
          <strong>{end.component}</strong>
          <small>{end.connector}</small>
        </div>
      ))}
      <div className="inspector-sep" />
      <CableEditor wires={cable.wires} power={power} onChange={(wires) => onChange({ wires })} />
      <div className="inspector-sep" />
      <button className="quiet-button wide" onClick={() => onChange({ straight: !cable.straight })}>
        {cable.straight ? 'Make curved' : 'Make straight'}
      </button>
      <div className="inspector-sep" />
      <button className="danger-button wide" onClick={onDelete}>
        <Trash2 size={16} /> Delete cable
      </button>
    </>
  )
}
