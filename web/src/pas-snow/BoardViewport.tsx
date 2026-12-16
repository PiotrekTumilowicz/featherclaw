/**
 * Viewport mapy: tylko zoom (kółko / pinch / przyciski).
 * Bez pan — nie koliduje z klikaniem pionków i pól.
 */
import {
  useRef,
  type ReactNode,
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
  const pinch = useRef<{ dist: number; scale: number } | null>(null)

  function onWheel(e: ReactWheelEvent) {
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.1 : 0.1
    onScale(clampScale(scale + delta))
  }

  function onTouchStart(e: ReactTouchEvent) {
    if (e.touches.length === 2) {
      const [a, b] = [e.touches[0], e.touches[1]]
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      pinch.current = { dist, scale }
    }
  }

  function onTouchMove(e: ReactTouchEvent) {
    if (e.touches.length === 2 && pinch.current) {
      e.preventDefault()
      const [a, b] = [e.touches[0], e.touches[1]]
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      const ratio = dist / Math.max(1, pinch.current.dist)
      onScale(clampScale(pinch.current.scale * ratio))
    }
  }

  function onTouchEnd(e: ReactTouchEvent) {
    if (e.touches.length < 2) pinch.current = null
  }

  function resetView(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    onScale(1)
  }

  function bumpScale(delta: number, e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    onScale(clampScale(scale + delta))
  }

  return (
    <div
      className={'ps-board-viewport' + (className ? ' ' + className : '')}
      onWheel={onWheel}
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
          aria-label="Reset zoom"
        >
          ⊙
        </button>
      </div>
      <div className="ps-board-viewport-stage">
        <div
          className="ps-board-scale"
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
