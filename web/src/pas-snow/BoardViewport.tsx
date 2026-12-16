/**
 * Viewport mapy: zoom + pan bez kradzieży LPM (klik w pionek / pole działa).
 * Pan: środkowy przycisk, Space+LPM, prawy przycisk, 2 palce.
 */
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react'

type Props = {
  scale: number
  onScale: (next: number) => void
  className?: string
  children: ReactNode
}

const MIN = 0.5
const MAX = 2.5

function clampScale(n: number) {
  return Math.min(MAX, Math.max(MIN, Math.round(n * 20) / 20))
}

export function BoardViewport({
  scale,
  onScale,
  className,
  children,
}: Props) {
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const drag = useRef<{
    active: boolean
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
  } | null>(null)
  const pinch = useRef<{ dist: number; scale: number } | null>(null)
  const spaceDown = useRef(false)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code !== 'Space') return
      spaceDown.current = e.type === 'keydown'
      // Nie scrolluj strony spacją nad mapą.
      if (e.type === 'keydown') {
        const t = e.target as HTMLElement | null
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
    }
  }, [])

  function onWheel(e: ReactWheelEvent) {
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.1 : 0.1
    onScale(clampScale(scale + delta))
  }

  /** LPM zostawiamy na klik w pola/pionki — pan tylko specjalnymi gestami. */
  function canPanWithPointer(e: ReactPointerEvent) {
    if (e.button === 1) return true
    if (e.button === 2) return true
    if (e.button === 0 && spaceDown.current) return true
    return false
  }

  function onPointerDown(e: ReactPointerEvent) {
    if (!canPanWithPointer(e)) return
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    }
  }

  function onPointerMove(e: ReactPointerEvent) {
    const d = drag.current
    if (!d?.active || d.pointerId !== e.pointerId) return
    setPan({
      x: d.originX + (e.clientX - d.startX),
      y: d.originY + (e.clientY - d.startY),
    })
  }

  function endDrag(e: ReactPointerEvent) {
    if (drag.current?.pointerId === e.pointerId) drag.current = null
  }

  function onTouchStart(e: ReactTouchEvent) {
    if (e.touches.length === 2) {
      const [a, b] = [e.touches[0], e.touches[1]]
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      pinch.current = { dist, scale }
      drag.current = {
        active: true,
        pointerId: -2,
        startX: (a.clientX + b.clientX) / 2,
        startY: (a.clientY + b.clientY) / 2,
        originX: pan.x,
        originY: pan.y,
      }
    }
  }

  function onTouchMove(e: ReactTouchEvent) {
    if (e.touches.length === 2 && pinch.current && drag.current) {
      e.preventDefault()
      const [a, b] = [e.touches[0], e.touches[1]]
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      const ratio = dist / Math.max(1, pinch.current.dist)
      onScale(clampScale(pinch.current.scale * ratio))
      const midX = (a.clientX + b.clientX) / 2
      const midY = (a.clientY + b.clientY) / 2
      setPan({
        x: drag.current.originX + (midX - drag.current.startX),
        y: drag.current.originY + (midY - drag.current.startY),
      })
    }
  }

  function onTouchEnd(e: ReactTouchEvent) {
    if (e.touches.length < 2) {
      pinch.current = null
      if (drag.current?.pointerId === -2) drag.current = null
    }
  }

  function resetView(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    setPan({ x: 0, y: 0 })
    onScale(1)
  }

  function bumpScale(delta: number, e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    onScale(clampScale(scale + delta))
  }

  return (
    <div
      className={
        'ps-board-viewport' +
        (className ? ' ' + className : '') +
        (spaceDown.current ? ' is-pan-ready' : '')
      }
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onContextMenu={(e) => e.preventDefault()}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      <div
        className="ps-board-viewport-controls"
        role="group"
        aria-label="Zoom mapy"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="ps-float-scale-btn"
          disabled={scale <= MIN}
          onClick={(e) => bumpScale(-0.1, e)}
        >
          −
        </button>
        <span>{Math.round(scale * 100)}%</span>
        <button
          type="button"
          className="ps-float-scale-btn"
          disabled={scale >= MAX}
          onClick={(e) => bumpScale(0.1, e)}
        >
          +
        </button>
        <button
          type="button"
          className="ps-float-scale-btn"
          onClick={resetView}
          aria-label="Wyśrodkuj mapę"
        >
          ⊙
        </button>
      </div>
      <div className="ps-board-viewport-stage">
        <div
          className="ps-board-scale"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: 'center center',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
