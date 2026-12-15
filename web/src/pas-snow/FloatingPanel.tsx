/**
 * Panel stołu: pasek tytułu = przesuwanie, krawędzie = skalowanie.
 * Współrzędne w % względem .ps-float-stage.
 */
import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import type { PanelRect } from './panelLayout'

type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

type Props = {
  id: string
  title: string
  rect: PanelRect
  zIndex: number
  locked?: boolean
  onFocus: () => void
  onChange: (rect: PanelRect) => void
  children: ReactNode
  extraHeader?: ReactNode
}

const EDGES: Edge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']

const EDGE_CURSOR: Record<Edge, string> = {
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
}

export function FloatingPanel({
  id,
  title,
  rect,
  zIndex,
  locked = false,
  onFocus,
  onChange,
  children,
  extraHeader,
}: Props) {
  const drag = useRef<{
    mode: 'move' | Edge
    startX: number
    startY: number
    origin: PanelRect
    parentW: number
    parentH: number
  } | null>(null)

  useEffect(() => {
    function onMove(e: PointerEvent) {
      const d = drag.current
      if (!d) return
      const dxPct = ((e.clientX - d.startX) / d.parentW) * 100
      const dyPct = ((e.clientY - d.startY) / d.parentH) * 100
      if (d.mode === 'move') {
        onChange({
          ...d.origin,
          x: clamp(d.origin.x + dxPct, 0, 100 - d.origin.w),
          y: clamp(d.origin.y + dyPct, 0, 100 - d.origin.h),
        })
        return
      }
      onChange(resizeFromEdge(d.origin, d.mode, dxPct, dyPct))
    }
    function onUp() {
      drag.current = null
      document.body.classList.remove('ps-panel-dragging')
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [onChange])

  function begin(
    mode: 'move' | Edge,
    e: ReactPointerEvent<HTMLElement>,
  ) {
    if (locked) return
    e.preventDefault()
    e.stopPropagation()
    onFocus()
    const parent =
      (e.currentTarget.closest('.ps-float-stage') as HTMLElement) ?? null
    if (!parent) return
    const box = parent.getBoundingClientRect()
    document.body.classList.add('ps-panel-dragging')
    drag.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origin: { ...rect },
      parentW: Math.max(1, box.width),
      parentH: Math.max(1, box.height),
    }
  }

  return (
    <section
      className={
        'ps-float-panel' +
        (locked ? ' is-locked' : ' is-movable') +
        (id === 'map' ? ' is-map' : '')
      }
      data-panel={id}
      style={{
        left: `${rect.x}%`,
        top: `${rect.y}%`,
        width: `${rect.w}%`,
        height: `${rect.h}%`,
        zIndex,
      }}
      onPointerDown={onFocus}
    >
      <header
        className="ps-float-title"
        onPointerDown={(e) => begin('move', e)}
      >
        <span className="ps-float-title-mark" aria-hidden />
        <span className="ps-float-title-text">{title}</span>
        {extraHeader}
      </header>
      <div className="ps-float-body">{children}</div>
      {!locked
        ? EDGES.map((edge) => (
            <div
              key={edge}
              className={`ps-float-edge ps-float-edge--${edge}`}
              style={{ cursor: EDGE_CURSOR[edge] }}
              aria-label={`Skaluj panel ${title} (${edge})`}
              onPointerDown={(e) => begin(edge, e)}
            />
          ))
        : null}
    </section>
  )
}

function resizeFromEdge(
  origin: PanelRect,
  edge: Edge,
  dx: number,
  dy: number,
): PanelRect {
  let { x, y, w, h } = origin
  const minW = 14
  const minH = 12

  if (edge.includes('e')) {
    w = clamp(origin.w + dx, minW, 100 - origin.x)
  }
  if (edge.includes('s')) {
    h = clamp(origin.h + dy, minH, 100 - origin.y)
  }
  if (edge.includes('w')) {
    const nextW = clamp(origin.w - dx, minW, origin.x + origin.w)
    x = origin.x + (origin.w - nextW)
    w = nextW
  }
  if (edge.includes('n')) {
    const nextH = clamp(origin.h - dy, minH, origin.y + origin.h)
    y = origin.y + (origin.h - nextH)
    h = nextH
  }

  x = clamp(x, 0, 100 - w)
  y = clamp(y, 0, 100 - h)
  return { x, y, w, h }
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}
