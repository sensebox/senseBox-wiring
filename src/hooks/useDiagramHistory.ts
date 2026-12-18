/** The current diagram with undo/redo. */
import { useCallback, useRef, useState } from 'react'
import type { Diagram } from '../core/model'

const MAX_UNDO_STEPS = 40

export type DiagramUpdate = Diagram | ((current: Diagram) => Diagram)

export function useDiagramHistory(initial: () => Diagram) {
  const [diagram, setDiagram] = useState(initial)
  const [past, setPast] = useState<Diagram[]>([])
  const [future, setFuture] = useState<Diagram[]>([])
  const diagramRef = useRef(diagram)
  diagramRef.current = diagram

  /** Remember `snapshot` as an undo step, e.g. the state before a drag. */
  const record = useCallback((snapshot: Diagram) => {
    setPast((p) => [...p.slice(-(MAX_UNDO_STEPS - 1)), snapshot])
    setFuture([])
  }, [])

  /** Change the diagram as one undoable step. */
  const commit = useCallback(
    (update: DiagramUpdate) => {
      record(structuredClone(diagramRef.current))
      setDiagram(update)
    },
    [record],
  )

  const undo = useCallback(() => {
    if (!past.length) return
    setFuture((f) => [diagramRef.current, ...f])
    setDiagram(past[past.length - 1])
    setPast((p) => p.slice(0, -1))
  }, [past])

  const redo = useCallback(() => {
    if (!future.length) return
    setPast((p) => [...p, diagramRef.current])
    setDiagram(future[0])
    setFuture((f) => f.slice(1))
  }, [future])

  /** Load another diagram and forget the undo history. */
  const reset = useCallback((next: Diagram) => {
    diagramRef.current = next
    setDiagram(next)
    setPast([])
    setFuture([])
  }, [])

  return {
    diagram,
    diagramRef,
    /** Change without an undo step (live drag updates, title typing). */
    setDiagram,
    commit,
    record,
    undo,
    redo,
    reset,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  }
}

export type DiagramHistory = ReturnType<typeof useDiagramHistory>
