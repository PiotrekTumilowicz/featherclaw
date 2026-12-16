/**
 * Viewport mapy: zoom (kółko / pinch / przyciski) + pan (przeciąganie / dwa palce).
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
  /** Gdy true — LPM maluje teren; pan tylko środkowym / dwoma palcami / Space. */
  paintMode?: boolean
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
  paintMode = false,
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null)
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
      if (e.code === 'Space') spaceDown.current = e.type === 'keydown'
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

  function canPanWithPointer(e: ReactPointerEvent) {
    if (e.button === 1) return true // middle
    if (e.button === 2) return true
    if (spaceDown.current) return true
    if (!paintMode && e.button === 0) return true
    return false
  }

  function onPointerDown(e: ReactPointerEvent) {
    if (!canPanWithPointer(e)) return
    e.preventDefault()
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
      drag.current = null
    }
  }

  function onTouchMove(e: ReactTouchEvent) {
    if (e.touches.length === 2 && pinch.current) {
      e.preventDefault()
      const [a, b] = [e.touches[0], e.touches[1]]
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      const ratio = dist / Math.max(1, pinch.current.dist)
      onScale(clampScale(pinch.current.scale * ratio))
    } else if (e.touches.length === 1 && !paintMode) {
      const t = e.touches[0]
      if (!drag.current) {
        drag.current = {
          active: true,
          pointerId: -1,
          startX: t.clientX,
          startY: t.clientY,
          originX: pan.x,
          originY: pan.y,
        }
      } else if (drag.current.active) {
        setPan({
          x: drag.current.originX + (t.clientX - drag.current.startX),
          y: drag.current.originY + (t.clientY - drag.current.startY),
        })
      }
    }
  }

  function onTouchEnd(e: ReactTouchEvent) {
    if (e.touches.length < 2) pinch.current = null
    if (e.touches.length === 0) drag.current = null
  }

  function resetView() {
    setPan({ x: 0, y: 0 })
    onScale(1)
  }

  return (
    <div
      ref={hostRef}
      className={'ps-board-viewport' + (className ? ' ' + className : '')}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onContextMenu={(e) => {
        if (paintMode) return
        e.preventDefault()
      }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      <div className="ps-board-viewport-controls" role="group" aria-label="Mapa">
        <button
          type="button"
          className="ps-float-scale-btn"
          disabled={scale <= MIN}
          onClick={() => onScale(clampScale(scale - 0.1))}
        >
          −
        </button>
        <span>{Math.round(scale * 100)}%</span>
        <button
          type="button"
          className="ps-float-scale-btn"
          disabled={scale >= MAX}
          onClick={() => onScale(clampScale(scale + 0.1))}
        >
          +
        </button>
        <button
          type="button"
          className="ps-float-scale-btn"
          onClick={resetView}
          title="Wyśrodkuj"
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
      <p className="ps-board-viewport-hint">
        {paintMode
          ? 'Zoom: kółko · Pan: środkowy przycisk / Space+LPM / 2 palce'
          : 'Zoom: kółko · Przesuwanie: przeciągnij lub 2 palce'}
      </p>
    </div>
  )
}
