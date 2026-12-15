/**
 * Panel jak w Photoshopie: pasek tytułu = przeciąganie, róg = skalowanie.
 * Współrzędne w % względem kontenera stołu.
 */
import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import type { PanelRect } from './panelLayout'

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
    mode: 'move' | 'resize'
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
      } else {
        onChange({
          ...d.origin,
          w: clamp(d.origin.w + dxPct, 14, 100 - d.origin.x),
          h: clamp(d.origin.h + dyPct, 12, 100 - d.origin.y),
        })
      }
    }
    function onUp() {
      drag.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [onChange])

  function begin(
    mode: 'move' | 'resize',
    e: ReactPointerEvent<HTMLElement>,
  ) {
    if (locked) return
    e.preventDefault()
    e.stopPropagation()
    onFocus()
    const parent = (e.currentTarget.closest('.ps-float-stage') as HTMLElement) ?? null
    if (!parent) return
    const box = parent.getBoundingClientRect()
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
      className={'ps-float-panel' + (locked ? '' : ' is-movable')}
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
        <span>{title}</span>
        {extraHeader}
      </header>
      <div className="ps-float-body">{children}</div>
      {!locked ? (
        <div
          className="ps-float-resize"
          aria-label={`Skaluj panel ${title}`}
          onPointerDown={(e) => begin('resize', e)}
        />
      ) : null}
    </section>
  )
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}
