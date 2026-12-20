import { useEffect, useRef } from 'react'
import { drawBanner, drawCat, drawPano } from './pixel/scenes'

type Kind = 'pano' | 'cat' | 1 | 2 | 3

const SIZE: Record<Kind, [number, number]> = {
  pano: [360, 87],
  cat: [24, 24],
  1: [320, 80],
  2: [320, 80],
  3: [320, 80],
}

function motionPaused() {
  if (typeof window === 'undefined') return true
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  return document.documentElement.dataset.motion === 'paused'
}

export function SceneCanvas({
  kind,
  label,
  className,
}: {
  kind: Kind
  label: string
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [width, height] = SIZE[kind]

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let tick = 0
    let timer = 0
    const paint = () => {
      if (kind === 'cat') drawCat(ctx)
      else if (kind === 'pano') drawPano(ctx, tick)
      else drawBanner(ctx, kind, tick)
    }
    const loop = () => {
      if (!document.hidden && !motionPaused() && kind !== 'cat') tick += 1
      paint()
      timer = window.setTimeout(loop, 125)
    }
    paint()
    if (kind !== 'cat') timer = window.setTimeout(loop, 125)
    return () => window.clearTimeout(timer)
  }, [kind])

  return (
    <canvas
      ref={ref}
      className={className}
      width={width}
      height={height}
      role="img"
      aria-label={label}
    />
  )
}

export function BezaMark() {
  return <SceneCanvas kind="cat" label="Beza" className="site-brand-logo" />
}
