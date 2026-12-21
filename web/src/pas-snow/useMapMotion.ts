import { useEffect, useState } from 'react'

function motionAllowed() {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return localStorage.getItem('beza-motion') !== 'paused'
}

/** Lokalna pauza animacji mapy. Nie steruje pollem, turami ani kośćmi. */
export function useMapMotion() {
  const [playing, setPlaying] = useState(motionAllowed)
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    const sync = () => setPlaying(motionAllowed())
    window.addEventListener('beza-motion', sync)
    window.addEventListener('storage', sync)
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    media.addEventListener('change', sync)
    return () => {
      window.removeEventListener('beza-motion', sync)
      window.removeEventListener('storage', sync)
      media.removeEventListener('change', sync)
    }
  }, [])
  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      if (!document.hidden) setFrame((f) => f + 1)
    }, 110)
    return () => window.clearInterval(id)
  }, [playing])
  return {
    playing,
    frame,
    toggle: () => {
      const next = !playing
      localStorage.setItem('beza-motion', next ? 'play' : 'paused')
      document.documentElement.dataset.motion = next ? 'play' : 'paused'
      setPlaying(next && motionAllowed())
      window.dispatchEvent(new Event('beza-motion'))
    },
  }
}
