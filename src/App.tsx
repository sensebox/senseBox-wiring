/**
 * The editor: owns the diagram, selection and drawing library, and connects the panels,
 * canvas and dialogs. Rendering lives in src/canvas, src/panels and src/dialogs; the rules
 * (cables, mounting, file formats) live in src/core.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from './canvas/Canvas'
import type { Selection } from './canvas/Canvas'
import { snapValue } from './core/annotations'
import type { Annotation } from './core/annotations'
import { builtinComponents } from './core/catalog'
import { downloadComponent, importComponentFile, resolveImagePaths } from './core/componentFile'
import { cableTopologyError, connectionError, portOccupied } from './core/connections'
import {
  activeDrawing,
  addDrawing,
  blankDiagram,
  deleteDrawing,
  DRAWING_LIBRARY_KEY,
  isDiagram,
  readDrawingLibrary,
  renameDrawing,
  updateActiveDrawing,
} from './core/drawingLibrary'
import type { DrawingLibrary } from './core/drawingLibrary'
import { downloadBlob, safeFileName } from './core/files'
import { compatible, resolveEndpoint, sameEndpoint, sizeOf, uid } from './core/model'
import type { Cable, ComponentDef, Connector, Diagram, Endpoint, Placed, Point } from './core/model'
import { findMount, findMounts, freeXbeeSlot, moduleXbeeConnector, mountedComponents } from './core/mounting'
import { loadCustomComponents, loadLegacyProject, saveCustomComponents } from './core/storage'
import { ComponentEditor } from './dialogs/ComponentEditor'
import { DrawingLibraryDialog } from './dialogs/DrawingLibraryDialog'
import { HelpDialog } from './dialogs/HelpDialog'
import { renderDiagramSvg, svgToPng } from './export/diagramExport'
import { useCanvasView } from './hooks/useCanvasView'
import { useDiagramHistory } from './hooks/useDiagramHistory'
import { CanvasToolbar } from './panels/CanvasToolbar'
import { AnnotationProperties } from './panels/inspector/AnnotationProperties'
import { CableProperties } from './panels/inspector/CableProperties'
import { CanvasOverview } from './panels/inspector/CanvasOverview'
import { ComponentProperties } from './panels/inspector/ComponentProperties'
import { InspectorPanel } from './panels/inspector/InspectorPanel'
import { LibraryPanel } from './panels/LibraryPanel'
import { TopBar } from './panels/TopBar'

const NOTICE_DURATION_MS = 3000
const MAX_COMPONENT_FILE_BYTES = 15_000_000

export default function App() {
  // --- State ------------------------------------------------------------------

  const [library, setLibrary] = useState(() => readDrawingLibrary(localStorage, loadLegacyProject()))
  const libraryRef = useRef(library)
  const history = useDiagramHistory(() => activeDrawing(library).diagram)
  const { diagram, diagramRef, commit } = history
  const [saved, setSaved] = useState(true)

  const [customDefs, setCustomDefs] = useState<ComponentDef[]>(loadCustomComponents)
  const [selection, setSelection] = useState<Selection>(null)
  /** First port clicked while creating a cable. */
  const [pending, setPending] = useState<Endpoint | null>(null)

  const [search, setSearch] = useState('')
  const [componentEditor, setComponentEditor] = useState<ComponentDef | 'new' | null>(null)
  const [showDrawings, setShowDrawings] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [mobileLibrary, setMobileLibrary] = useState(false)
  const [showGrid, setShowGrid] = useState(true)
  const [snapToGrid, setSnapToGrid] = useState(false)
  const [showPorts, setShowPorts] = useState(false)
  const [notice, setNotice] = useState('')

  const stage = useRef<SVGSVGElement>(null)
  const canvas = useCanvasView(stage)

  // --- Derived data -------------------------------------------------------------

  /** Browser-local components override shared ones with the same ID. */
  const defs = useMemo(
    () => [...builtinComponents.filter((d) => !customDefs.some((c) => c.id === d.id)), ...customDefs],
    [customDefs],
  )
  const defsById = useMemo(() => new Map(defs.map((d) => [d.id, d])), [defs])
  const components = useMemo(() => mountedComponents(diagram, defsById), [diagram, defsById])
  const placedById = useMemo(() => new Map(components.map((p) => [p.id, p])), [components])
  const mounts = useMemo(() => findMounts(diagram, defsById), [diagram, defsById])

  const selectedComponent = selection?.kind === 'component' ? placedById.get(selection.id) : undefined
  const selectedDef = selectedComponent && defsById.get(selectedComponent.defId)
  const selectedMount = mounts.find((m) => m.module.componentId === selectedComponent?.id)
  const selectedCable = selection?.kind === 'cable' ? diagram.cables.find((c) => c.id === selection.id) : undefined
  const selectedAnnotation =
    selection?.kind === 'annotation' ? diagram.annotations?.find((a) => a.id === selection.id) : undefined

  const flash = useCallback((message: string) => {
    setNotice(message)
    setTimeout(() => setNotice(''), NOTICE_DURATION_MS)
  }, [])

  // --- Saving -------------------------------------------------------------------

  const persistLibrary = useCallback(
    (next: DrawingLibrary) => {
      try {
        localStorage.setItem(DRAWING_LIBRARY_KEY, JSON.stringify(next))
        libraryRef.current = next
        setLibrary(next)
        setSaved(true)
        return true
      } catch {
        setSaved(false)
        flash('Could not save drawings on this device. Export JSON to keep your changes.')
        return false
      }
    },
    [flash],
  )

  // Autosave the active drawing and the personal component catalog.
  useEffect(() => {
    persistLibrary(updateActiveDrawing(libraryRef.current, diagram))
  }, [diagram, persistLibrary])

  useEffect(() => {
    if (!saveCustomComponents(customDefs)) flash('Image too large for browser storage. Export your data.')
  }, [customDefs, flash])

  // --- Drawings -----------------------------------------------------------------

  const currentLibrary = () => updateActiveDrawing(libraryRef.current, diagramRef.current)

  const switchDrawing = (next: DrawingLibrary) => {
    if (!persistLibrary(next)) return
    history.reset(activeDrawing(next).diagram)
    setSelection(null)
    setPending(null)
    canvas.reset()
    setShowDrawings(false)
  }

  const drawingActions = {
    onCreate: (title: string) => switchDrawing(addDrawing(currentLibrary(), blankDiagram(title))),
    onOpen: (id: string) => switchDrawing({ ...currentLibrary(), activeId: id }),
    onRename: (id: string, title: string) => {
      const next = renameDrawing(currentLibrary(), id, title)
      if (persistLibrary(next) && id === next.activeId) history.setDiagram(activeDrawing(next).diagram)
    },
    onDuplicate: (id: string) => {
      const source = currentLibrary().drawings.find((d) => d.id === id)
      if (!source) return
      const copy = { ...structuredClone(source.diagram), title: `${source.diagram.title} (copy)` }
      switchDrawing(addDrawing(currentLibrary(), copy))
    },
    onDelete: (id: string) => {
      const current = currentLibrary()
      const next = deleteDrawing(current, id)
      if (next.activeId !== current.activeId) switchDrawing(next)
      else persistLibrary(next)
    },
  }

  // --- Editing ------------------------------------------------------------------

  const undo = () => {
    history.undo()
    setPending(null)
  }
  const redo = () => {
    history.redo()
    setPending(null)
  }

  const deleteComponent = (id: string) => {
    commit((d) => ({
      ...d,
      // Keep mounted modules where they are shown when their host is removed.
      components: mountedComponents(d, defsById).filter((p) => p.id !== id),
      cables: d.cables.filter((c) => c.from.componentId !== id && c.to.componentId !== id),
    }))
    setSelection(null)
    setPending(null)
  }

  const deleteSelected = () => {
    if (!selection) return
    if (selection.kind === 'component') return deleteComponent(selection.id)
    if (selection.kind === 'annotation') {
      commit((d) => ({ ...d, annotations: (d.annotations ?? []).filter((a) => a.id !== selection.id) }))
    } else {
      commit((d) => ({ ...d, cables: d.cables.filter((c) => c.id !== selection.id) }))
    }
    setSelection(null)
    setPending(null)
  }

  // Keyboard shortcuts (ignored while typing or while a dialog is open).
  const shortcuts = useRef({ undo, redo, deleteSelected })
  shortcuts.current = { undo, redo, deleteSelected }
  useEffect(() => {
    if (componentEditor || showDrawings) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return
      const command = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()
      if (command && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) shortcuts.current.redo()
        else shortcuts.current.undo()
      } else if (command && key === 'y') {
        e.preventDefault()
        shortcuts.current.redo()
      } else if (e.key === 'Escape') {
        setPending(null)
        setSelection(null)
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        shortcuts.current.deleteSelected()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [componentEditor, showDrawings])

  /** Add a component at `at`, or near the center of the view. Bee modules mount into a free slot. */
  const addComponent = (defId: string, at?: Point) => {
    const { view } = canvas
    const jitter = () => (Math.random() - 0.5) * 75
    const placed: Placed = {
      id: uid(),
      defId,
      x: snapValue(at?.x ?? view.x + view.w * 0.5 + jitter(), snapToGrid),
      y: snapValue(at?.y ?? view.y + view.h * 0.5 + jitter(), snapToGrid),
      rotation: 0,
    }
    const def = defsById.get(defId)
    const moduleConnector = def && moduleXbeeConnector(def)
    commit((d) => {
      const slot = moduleConnector && freeXbeeSlot(d, defsById, selectedComponent?.id)
      const mount: Cable[] = slot
        ? [{ id: uid(), from: slot, to: { componentId: placed.id, connectorId: moduleConnector.id } }]
        : []
      return { ...d, components: [...d.components, placed], cables: [...d.cables, ...mount] }
    })
    setSelection({ kind: 'component', id: placed.id })
    setMobileLibrary(false)
  }

  /** First click starts a cable, the second click on a compatible port completes it. */
  const onPortClick = (p: Placed, c: Connector) => {
    const endpoint = { componentId: p.id, connectorId: c.id }
    if (!pending) {
      if (portOccupied(diagram.cables, endpoint)) {
        flash('This port already has a cable. Remove it or choose a free port.')
        return
      }
      setPending(endpoint)
      flash('Select a compatible connector to finish the cable.')
      return
    }
    if (sameEndpoint(pending, endpoint)) return setPending(null)
    if (pending.componentId === endpoint.componentId) return flash('Connect two different components.')

    const source = resolveEndpoint(pending, placedById, defsById)
    if (!source || !compatible(source.connector, c)) {
      return flash(`Incompatible connectors: ${source?.connector.kind ?? 'unknown'} ↔ ${c.kind}`)
    }
    const candidate = { id: 'candidate', from: pending, to: endpoint }
    if (c.kind === 'xbee' && !findMount(candidate, diagram.components, defsById)) {
      return flash('Connect an XBee module (such as the BLE-Bee) to a controller’s XBee slot.')
    }
    const error = connectionError(diagram.cables, pending, endpoint)
    if (error) return flash(error)

    const cable = { id: uid(), from: pending, to: endpoint }
    commit((d) => ({ ...d, cables: [...d.cables, cable] }))
    setPending(null)
    setSelection({ kind: 'cable', id: cable.id })
  }

  const changeSelectedComponent = (patch: Partial<Placed>) => {
    if (!selectedComponent) return
    if (selectedMount && ('x' in patch || 'y' in patch || 'rotation' in patch)) {
      return flash('Detach the module to change its position or rotation.')
    }
    if (patch.x !== undefined) patch.x = snapValue(patch.x, snapToGrid)
    if (patch.y !== undefined) patch.y = snapValue(patch.y, snapToGrid)
    commit((d) => ({
      ...d,
      components: d.components.map((p) => (p.id === selectedComponent.id ? { ...p, ...patch } : p)),
    }))
  }

  const toggleSelectedMount = () => {
    if (!selectedComponent || !selectedDef) return
    if (selectedMount) {
      // Detach: place the module next to where it was mounted.
      const offset = sizeOf(selectedDef).w + 25
      commit((d) => ({
        ...d,
        components: mountedComponents(d, defsById).map((p) =>
          p.id === selectedComponent.id ? { ...p, x: p.x + offset } : p,
        ),
        cables: d.cables.filter((c) => c.id !== selectedMount.cableId),
      }))
      return
    }
    const slot = freeXbeeSlot(diagram, defsById)
    const moduleConnector = moduleXbeeConnector(selectedDef)
    if (!slot || !moduleConnector) return flash('Add an MCU with a free XBee slot first.')
    const to = { componentId: selectedComponent.id, connectorId: moduleConnector.id }
    const error = connectionError(diagram.cables, slot, to)
    if (error) return flash(error)
    commit((d) => ({ ...d, cables: [...d.cables, { id: uid(), from: slot, to }] }))
  }

  const addAnnotation = (kind: Annotation['kind']) => {
    const { view } = canvas
    const x = snapValue(view.x + view.w * 0.45, snapToGrid)
    const y = snapValue(view.y + view.h * 0.35, snapToGrid)
    const annotation: Annotation =
      kind === 'text'
        ? { id: uid(), kind, x, y, color: '#29352b', text: 'Your text', fontSize: 20, background: true }
        : { id: uid(), kind, x, y, x2: snapValue(x + 132, snapToGrid), y2: y, color: '#62a044', strokeWidth: 3 }
    commit((d) => ({ ...d, annotations: [...(d.annotations ?? []), annotation] }))
    setSelection({ kind: 'annotation', id: annotation.id })
    setPending(null)
  }

  const updateAnnotation = (annotation: Annotation) =>
    commit((d) => ({
      ...d,
      annotations: (d.annotations ?? []).map((a) => (a.id === annotation.id ? annotation : a)),
    }))

  const updateCable = (id: string, patch: Partial<Cable>) =>
    commit((d) => ({ ...d, cables: d.cables.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))

  // --- Custom components --------------------------------------------------------

  const saveComponent = (def: ComponentDef) => {
    const existing = customDefs.some((d) => d.id === def.id)
    const next = existing ? customDefs.map((d) => (d.id === def.id ? def : d)) : [...customDefs, def]
    if (!saveCustomComponents(next)) return false
    setCustomDefs(next)
    if (existing) {
      // Remove cables attached to connectors that no longer exist.
      const affected = new Set(diagram.components.filter((p) => p.defId === def.id).map((p) => p.id))
      const stale = (e: Endpoint) => affected.has(e.componentId) && !def.connectors.some((c) => c.id === e.connectorId)
      if (diagram.cables.some((c) => stale(c.from) || stale(c.to))) {
        commit((d) => ({ ...d, cables: d.cables.filter((c) => !stale(c.from) && !stale(c.to)) }))
      }
    } else {
      setSearch(def.name)
      addComponent(def.id)
    }
    setComponentEditor(null)
    flash(existing ? 'Component updated.' : 'Component created.')
    return true
  }

  const importComponent = async (file: File) => {
    try {
      if (file.size > MAX_COMPONENT_FILE_BYTES) throw new Error('Component file is too large (maximum 15 MB).')
      const def = resolveImagePaths(await importComponentFile(file), import.meta.env.BASE_URL)
      if (defsById.has(def.id)) {
        def.id = `custom-${uid()}`
        def.name += ' (imported)'
      }
      setComponentEditor({ ...def, custom: true })
    } catch (error) {
      flash((error as Error).message)
    }
  }

  const exportComponent = async (def: ComponentDef) => {
    try {
      await downloadComponent(def)
    } catch (error) {
      flash((error as Error).message)
    }
  }

  // --- Import / export ----------------------------------------------------------

  const fileName = (extension: string) => `${safeFileName(diagram.title)}.${extension}`

  const exportJson = () => {
    const json = JSON.stringify({ diagram, customComponents: customDefs }, null, 2)
    downloadBlob(new Blob([json], { type: 'application/json' }), fileName('json'))
  }

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text())
      const imported: Diagram = parsed.diagram ?? parsed
      if (!isDiagram(imported)) throw new Error()
      const topologyError = cableTopologyError(imported.cables)
      if (topologyError) return flash(`Cannot import: ${topologyError}`)
      const incoming = parsed.customComponents
      if (Array.isArray(incoming)) {
        setCustomDefs((prev) => [
          ...prev.filter((x) => !incoming.some((y: ComponentDef) => y.id === x.id)),
          ...incoming.filter((x: ComponentDef) => x.custom),
        ])
      }
      switchDrawing(addDrawing(currentLibrary(), imported))
    } catch {
      flash('Invalid diagram JSON.')
    }
  }

  const renderSvg = () => renderDiagramSvg(stage.current!, components, defsById)

  const exportSvg = async () => {
    try {
      const xml = await renderSvg()
      downloadBlob(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }), fileName('svg'))
    } catch {
      flash('Export failed: a component image could not be loaded.')
    }
  }

  const exportPng = async () => {
    let xml: string
    try {
      xml = await renderSvg()
    } catch {
      return flash('Export failed: a component image could not be loaded.')
    }
    try {
      downloadBlob(await svgToPng(xml), fileName('png'))
    } catch {
      flash('PNG conversion failed. Try SVG export.')
    }
  }

  // --- Layout -------------------------------------------------------------------

  const wiredPorts = new Set(
    diagram.cables.flatMap((c) => [c.from, c.to]).map((e) => `${e.componentId}/${e.connectorId}`),
  )

  const cableEndInfo = (e: Endpoint) => {
    const def = defsById.get(placedById.get(e.componentId)?.defId ?? '')
    return {
      component: def?.name ?? 'Unknown',
      connector: def?.connectors.find((c) => c.id === e.connectorId)?.label ?? e.connectorId,
    }
  }

  return (
    <div className="app-shell">
      <TopBar
        title={diagram.title}
        onTitleChange={(title) => history.setDiagram((d) => ({ ...d, title }))}
        saved={saved}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onUndo={undo}
        onRedo={redo}
        onOpenDrawings={() => setShowDrawings(true)}
        onToggleLibrary={() => setMobileLibrary((open) => !open)}
        onOpenFile={(file) => void importJson(file)}
        onExportPng={() => void exportPng()}
        onExportSvg={() => void exportSvg()}
        onExportJson={exportJson}
      />

      <div className="workarea">
        <LibraryPanel
          components={defs}
          search={search}
          onSearchChange={setSearch}
          mobileOpen={mobileLibrary}
          onClose={() => setMobileLibrary(false)}
          onAdd={(id) => addComponent(id)}
          onCreateComponent={() => setComponentEditor('new')}
          onImportComponent={(file) => void importComponent(file)}
        />

        <main className="canvas-section">
          <CanvasToolbar
            componentCount={diagram.components.length}
            cableCount={diagram.cables.length}
            onAddText={() => addAnnotation('text')}
            onAddArrow={() => addAnnotation('arrow')}
            snapToGrid={snapToGrid}
            onToggleSnap={() => setSnapToGrid((s) => !s)}
            showPorts={showPorts}
            onTogglePorts={() => setShowPorts((s) => !s)}
            showGrid={showGrid}
            onToggleGrid={() => setShowGrid((s) => !s)}
            onHelp={() => setShowHelp(true)}
          />
          <Canvas
            stageRef={stage}
            canvas={canvas}
            history={history}
            defs={defsById}
            components={components}
            mounts={mounts}
            selection={selection}
            onSelect={setSelection}
            pending={pending}
            onCancelPending={() => setPending(null)}
            onPortClick={onPortClick}
            onDropComponent={addComponent}
            showGrid={showGrid}
            showPorts={showPorts}
            onShowPortsChange={setShowPorts}
            snapToGrid={snapToGrid}
            flash={flash}
          />
          <div className="statusbar">
            <span>
              <span className="statusbullet" /> Ready
            </span>
            <span>Click ports to wire · Toggle Ports to show colors · Scroll to zoom</span>
            <span>All dimensions in mm</span>
          </div>
        </main>

        <InspectorPanel hasSelection={!!selection} onClearSelection={() => setSelection(null)}>
          {selectedAnnotation ? (
            <AnnotationProperties
              annotation={selectedAnnotation}
              onChange={updateAnnotation}
              onDelete={deleteSelected}
            />
          ) : selectedComponent && selectedDef ? (
            <ComponentProperties
              placed={selectedComponent}
              def={selectedDef}
              mounted={!!selectedMount}
              isWired={(connectorId) => wiredPorts.has(`${selectedComponent.id}/${connectorId}`)}
              onChange={changeSelectedComponent}
              onSideChange={(side) => {
                changeSelectedComponent({ side })
                setPending(null)
              }}
              onToggleMount={toggleSelectedMount}
              onDownload={() => void exportComponent(selectedDef)}
              onEdit={() => setComponentEditor(selectedDef)}
              onDelete={deleteSelected}
            />
          ) : selectedCable ? (
            <CableProperties
              cable={selectedCable}
              ends={[cableEndInfo(selectedCable.from), cableEndInfo(selectedCable.to)]}
              power={[selectedCable.from, selectedCable.to].some(
                (e) => resolveEndpoint(e, placedById, defsById)?.connector.kind === 'power',
              )}
              onChange={(patch) => updateCable(selectedCable.id, patch)}
              onDelete={deleteSelected}
            />
          ) : (
            <CanvasOverview
              diagram={diagram}
              defs={defsById}
              onSelect={(id) => {
                setSelection({ kind: 'component', id })
                setPending(null)
              }}
              onDelete={deleteComponent}
            />
          )}
        </InspectorPanel>
      </div>

      {showDrawings && (
        <DrawingLibraryDialog
          library={updateActiveDrawing(library, diagram)}
          onClose={() => setShowDrawings(false)}
          {...drawingActions}
        />
      )}
      {componentEditor && (
        <ComponentEditor
          initial={componentEditor === 'new' ? undefined : componentEditor}
          onClose={() => setComponentEditor(null)}
          onSave={saveComponent}
        />
      )}
      {showHelp && <HelpDialog onClose={() => setShowHelp(false)} />}
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
    </div>
  )
}
