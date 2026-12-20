import { useEffect, useState } from 'react'

/** Lokalna pauza animacji mapy. Nie steruje pollem, turami ani kośćmi. */
export function useMapMotion() {
  const [playing, setPlaying] = useState(
    () =>
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      if (!document.hidden) setFrame((f) => f + 1)
    }, 110)
    return () => window.clearInterval(id)
  }, [playing])
  return { playing, frame, toggle: () => setPlaying((p) => !p) }
}
