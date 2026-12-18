/** Pan and zoom of the canvas: which part of the infinite drawing is visible. */
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject, WheelEvent } from 'react'
import { drawingCenter } from '../export/diagramExport'
import type { Point } from '../core/model'

/** Visible area in canvas units. */
export type View = { x: number; y: number; w: number; h: number }

const INITIAL_VIEW: View = { x: 0, y: 0, w: 1200, h: 760 }
const MIN_WIDTH = 250
const MAX_WIDTH = 4000
const WHEEL_ZOOM_STEP = 0.12

const clampWidth = (w: number) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, w))

export function useCanvasView(stage: RefObject<SVGSVGElement>) {
  const [view, setView] = useState<View>(INITIAL_VIEW)
  const viewRef = useRef(view)
  viewRef.current = view
  const canvasSize = useRef({ width: 0, height: 0 })

  // Keep the canvas units per pixel when the window or a panel changes size.
  const fitToElement = useCallback(() => {
    const rect = stage.current?.getBoundingClientRect()
    if (!rect?.width || !rect.height) return
    const previous = canvasSize.current
    if (rect.width === previous.width && rect.height === previous.height) return
    canvasSize.current = { width: rect.width, height: rect.height }
    setView((v) => {
      const w = previous.width ? (v.w * rect.width) / previous.width : v.w
      return { ...v, w, h: (w * rect.height) / rect.width }
    })
  }, [stage])

  // Establish the aspect ratio before the first paint, then follow resizes.
  useLayoutEffect(() => {
    fitToElement()
    if (!stage.current) return
    const observer = new ResizeObserver(fitToElement)
    observer.observe(stage.current)
    return () => observer.disconnect()
  }, [fitToElement, stage])

  /** Canvas coordinates of a mouse/pointer position. */
  const toCanvas = useCallback(
    (e: { clientX: number; clientY: number }): Point => {
      const r = stage.current!.getBoundingClientRect()
      const v = viewRef.current
      return { x: v.x + ((e.clientX - r.left) / r.width) * v.w, y: v.y + ((e.clientY - r.top) / r.height) * v.h }
    },
    [stage],
  )

  /** Convert a screen-pixel distance to canvas units. */
  const toCanvasDelta = useCallback(
    (dx: number, dy: number, v = viewRef.current): Point => {
      const r = stage.current!.getBoundingClientRect()
      return { x: (dx * v.w) / r.width, y: (dy * v.h) / r.height }
    },
    [stage],
  )

  const reset = useCallback(() => {
    const rect = stage.current?.getBoundingClientRect()
    const h = rect?.width ? (INITIAL_VIEW.w * rect.height) / rect.width : INITIAL_VIEW.h
    setView({ ...INITIAL_VIEW, h })
  }, [stage])

  /** Center the drawing at the current zoom, or reset an empty canvas. */
  const center = useCallback(() => {
    const point = stage.current && drawingCenter(stage.current)
    if (!point) return reset()
    setView((v) => ({ ...v, x: point.x - v.w / 2, y: point.y - v.h / 2 }))
  }, [stage, reset])

  /** Zoom around the center; factor > 1 zooms out. */
  const zoom = useCallback((factor: number) => {
    setView((v) => {
      const w = clampWidth(v.w * factor)
      const h = (v.h * w) / v.w
      return { x: v.x + (v.w - w) / 2, y: v.y + (v.h - h) / 2, w, h }
    })
  }, [])

  /** Zoom around the mouse position. */
  const onWheel = useCallback(
    (e: WheelEvent<SVGSVGElement>) => {
      e.preventDefault()
      const svg = stage.current!
      const p = toCanvas(e)
      const v = viewRef.current
      const w = clampWidth(v.w * Math.exp(Math.sign(e.deltaY) * WHEEL_ZOOM_STEP))
      const h = (w * svg.clientHeight) / svg.clientWidth
      const sx = (p.x - v.x) / v.w
      const sy = (p.y - v.y) / v.h
      setView({ x: p.x - sx * w, y: p.y - sy * h, w, h })
    },
    [stage, toCanvas],
  )

  return {
    view,
    viewRef,
    setView,
    toCanvas,
    toCanvasDelta,
    reset,
    center,
    zoom,
    onWheel,
    /** Zoom level in percent, relative to the initial view. */
    zoomPercent: Math.round((INITIAL_VIEW.w / view.w) * 100),
  }
}

export type CanvasView = ReturnType<typeof useCanvasView>
