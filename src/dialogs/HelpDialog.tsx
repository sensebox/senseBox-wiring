import { ArrowDownToLine, ImagePlus, Layers3, Move, Waypoints, X } from 'lucide-react'

const STEPS = [
  { icon: Layers3, title: 'Add components', text: 'Click or drag a component from the library to the canvas.' },
  {
    icon: Waypoints,
    title: 'Connect ports',
    text: 'Enable Ports to show connection points, then click a port and a compatible port on another component. The bottom-left legend explains the colors. Port colors indicate signal categories, not guaranteed electrical safety.',
  },
  {
    icon: Move,
    title: 'Arrange your layout',
    text: 'Drag boards to move, drag blank canvas to pan, use scroll to zoom, rotate in the inspector.',
  },
  {
    icon: ImagePlus,
    title: 'Bring your own PNG',
    text: 'Choose Add your own, select the board area, set its dimensions in millimeters and place connectors in the component editor.',
  },
  {
    icon: ArrowDownToLine,
    title: 'Export',
    text: 'Save a PNG, an SVG (which embeds your uploaded bitmap), or editable JSON for sharing and later import.',
  },
]

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" aria-label="Close help" onClick={onClose}>
          <X size={20} />
        </button>
        <span className="eyebrow">GETTING STARTED</span>
        <h2>Build a senseBox wiring diagram</h2>
        <div className="help-list">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <Icon />
              <span>
                <strong>{title}</strong>
                {text}
              </span>
            </div>
          ))}
        </div>
        <p className="warning-text">
          Components with a photo use original board renderings; the others use illustrative artwork. Dimensions and
          connector placements are not verified hardware footprints or pinouts. Check exact JST/Qwiic type, pin ordering
          and voltage before wiring real hardware.
        </p>
        <button className="primary-button wide" onClick={onClose}>
          Start designing
        </button>
      </div>
    </div>
  )
}
