import { ArrowUpRight, CircleHelp, Grid3X3, Magnet, MousePointer2, PlugZap, Type } from 'lucide-react'
import type { ReactNode } from 'react'

export function CanvasToolbar(props: {
  componentCount: number
  cableCount: number
  onAddText: () => void
  onAddArrow: () => void
  snapToGrid: boolean
  onToggleSnap: () => void
  showPorts: boolean
  onTogglePorts: () => void
  showGrid: boolean
  onToggleGrid: () => void
  onHelp: () => void
}) {
  return (
    <div className="canvas-toolbar">
      <div className="tool-status">
        <span className="tool-icon">
          <MousePointer2 size={17} />
        </span>
        <strong>Canvas</strong>
        <span className="separator">/</span>
        <span>{props.componentCount} components</span>
        <span className="dotsep">·</span>
        <span>{props.cableCount} cables</span>
      </div>
      <div className="canvas-tools">
        <ToolButton title="Add text" icon={<Type size={17} />} label="Text" onClick={props.onAddText} />
        <ToolButton title="Add arrow" icon={<ArrowUpRight size={17} />} label="Arrow" onClick={props.onAddArrow} />
        <ToolButton
          title="Align to grid"
          icon={<Magnet size={17} />}
          label="Snap"
          active={props.snapToGrid}
          onClick={props.onToggleSnap}
        />
        <ToolButton
          title="Show or hide port colors"
          icon={<PlugZap size={17} />}
          label="Ports"
          active={props.showPorts}
          onClick={props.onTogglePorts}
        />
        <ToolButton
          title="Toggle grid"
          icon={<Grid3X3 size={17} />}
          label="Grid"
          active={props.showGrid}
          onClick={props.onToggleGrid}
        />
        <button className="icon-button" title="Help" aria-label="Help" onClick={props.onHelp}>
          <CircleHelp size={18} />
        </button>
      </div>
    </div>
  )
}

function ToolButton(props: { title: string; icon: ReactNode; label: string; active?: boolean; onClick: () => void }) {
  const toggle = props.active !== undefined
  return (
    <button
      className={props.active ? 'tool-toggle active' : 'tool-toggle'}
      aria-pressed={toggle ? props.active : undefined}
      title={props.title}
      onClick={props.onClick}
    >
      {props.icon}
      <span>{props.label}</span>
    </button>
  )
}
