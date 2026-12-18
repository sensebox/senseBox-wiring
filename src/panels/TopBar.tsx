import { useRef } from 'react'
import { ChevronDown, Code2, Download, FileJson, ImagePlus, Layers3, Menu, Redo2, Undo2, Upload } from 'lucide-react'

export function TopBar(props: {
  title: string
  onTitleChange: (title: string) => void
  saved: boolean
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onOpenDrawings: () => void
  onToggleLibrary: () => void
  onOpenFile: (file: File) => void
  onExportPng: () => void
  onExportSvg: () => void
  onExportJson: () => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    <header className="topbar">
      <div className="brand">
        <img src={`${import.meta.env.BASE_URL}brand/sensebox-logo.svg`} alt="senseBox" />
        <span className="brand-product">:wiring</span>
      </div>
      <div className="topbar-divider" />
      <button
        className="quiet-button drawings-button"
        aria-label="My drawings"
        title="My drawings"
        onClick={props.onOpenDrawings}
      >
        <Layers3 size={17} />
        <span>My drawings</span>
      </button>
      <input
        className="project-name"
        aria-label="Diagram title"
        value={props.title}
        onChange={(e) => props.onTitleChange(e.target.value)}
      />
      <span className="saved-indicator">
        <span className="saved-dot" /> {props.saved ? 'Saved on this device' : 'Unsaved changes'}
      </span>

      <div className="top-actions">
        <button
          className="icon-button mobile-menu"
          title="Show component library"
          aria-label="Show component library"
          onClick={props.onToggleLibrary}
        >
          <Menu size={19} />
        </button>
        <button className="icon-button" title="Undo" aria-label="Undo" disabled={!props.canUndo} onClick={props.onUndo}>
          <Undo2 size={18} />
        </button>
        <button className="icon-button" title="Redo" aria-label="Redo" disabled={!props.canRedo} onClick={props.onRedo}>
          <Redo2 size={18} />
        </button>
        <div className="topbar-divider" />
        <button className="quiet-button" onClick={() => fileInput.current?.click()}>
          <Upload size={16} /> <span>Open</span>
        </button>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept="application/json,.json"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) props.onOpenFile(file)
          }}
        />
        <details className="export-menu">
          <summary className="primary-button">
            <Download size={17} /> Export <ChevronDown size={15} />
          </summary>
          <div className="export-dropdown">
            <button onClick={props.onExportPng}>
              <ImagePlus size={16} /> PNG image
            </button>
            <button onClick={props.onExportSvg}>
              <Code2 size={16} /> SVG vector
            </button>
            <button onClick={props.onExportJson}>
              <FileJson size={16} /> Editable project JSON
            </button>
          </div>
        </details>
      </div>
    </header>
  )
}
