/**
 * Menu pionka na mapie: PPM (desktop) / długie przytrzymanie (telefon).
 */
import { useEffect, useRef } from 'react'

export type TokenMenuState = {
  tokenKey: string
  cellKey: string
  x: number
  y: number
}

type Props = {
  menu: TokenMenuState
  tokenLabel: string
  hidden: boolean
  canDuplicate?: boolean
  onEdit: () => void
  onDuplicate?: () => void
  onToggleHide: () => void
  onFogCover: () => void
  onRemove: () => void
  onClose: () => void
}

export function TokenContextMenu({
  menu,
  tokenLabel,
  hidden,
  canDuplicate = false,
  onEdit,
  onDuplicate,
  onToggleHide,
  onFogCover,
  onRemove,
  onClose,
}: Props) {
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    function onDoc(e: MouseEvent | TouchEvent) {
      if (!ref.current) return
      if (e.target instanceof Node && ref.current.contains(e.target)) return
      onClose()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('touchstart', onDoc, { passive: true })
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('touchstart', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const left = Math.min(
    menu.x,
    typeof window !== 'undefined' ? window.innerWidth - 180 : menu.x,
  )
  const top = Math.min(
    menu.y,
    typeof window !== 'undefined' ? window.innerHeight - 220 : menu.y,
  )

  return (
    <div
      ref={ref}
      className="ps-token-menu"
      role="menu"
      aria-label={`Postać ${tokenLabel}`}
      style={{ left, top }}
    >
      <header className="ps-token-menu-head">{tokenLabel}</header>
      <button type="button" role="menuitem" onClick={onEdit}>
        Edytuj
      </button>
      {canDuplicate && onDuplicate ? (
        <button type="button" role="menuitem" onClick={onDuplicate}>
          Duplikuj
        </button>
      ) : null}
      <button type="button" role="menuitem" onClick={onToggleHide}>
        {hidden ? 'Pokaż' : 'Ukryj'}
      </button>
      <button type="button" role="menuitem" onClick={onFogCover}>
        Zasłoń
      </button>
      <button
        type="button"
        role="menuitem"
        className="is-danger"
        onClick={onRemove}
      >
        Usuń
      </button>
    </div>
  )
}
