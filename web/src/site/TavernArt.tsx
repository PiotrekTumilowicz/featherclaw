import { useEffect, useRef } from 'react'
import {
  drawCouncilBird,
  drawEmptySeat,
  drawTavernRoom,
  drawTavernTable,
} from './pixel/scenes'

function motionPaused() {
  if (typeof window === 'undefined') return true
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  return document.documentElement.dataset.motion === 'paused'
}

function usePixelLoop(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, tick: number) => void,
  animate: boolean,
) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let tick = 0
    let timer = 0
    const paint = () => draw(ctx, tick)
    const loop = () => {
      if (!document.hidden && !motionPaused() && animate) tick += 1
      paint()
      timer = window.setTimeout(loop, 160)
    }
    paint()
    if (animate) timer = window.setTimeout(loop, 160)
    return () => window.clearTimeout(timer)
  }, [animate, draw, height, width])
  return ref
}

export function TavernRoom() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const parent = canvas?.parentElement
    if (!canvas || !parent) return
    let tick = 0
    let timer = 0
    const paint = () => {
      const box = parent.getBoundingClientRect()
      const portrait = box.height > box.width * 1.05
      const width = portrait ? 120 : 320
      const height = portrait ? 168 : 180
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      const ctx = canvas.getContext('2d')
      if (ctx) drawTavernRoom(ctx, tick, width, height)
    }
    const loop = () => {
      if (!document.hidden && !motionPaused()) tick += 1
      paint()
      timer = window.setTimeout(loop, 160)
    }
    paint()
    const observer = new ResizeObserver(paint)
    observer.observe(parent)
    timer = window.setTimeout(loop, 160)
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [])
  return (
    <canvas
      ref={ref}
      className="tavern-room"
      width={320}
      height={180}
      aria-hidden
    />
  )
}

export function TavernTable() {
  const ref = usePixelLoop(200, 120, drawTavernTable, true)
  return (
    <canvas
      ref={ref}
      className="tavern-table"
      width={200}
      height={120}
      aria-hidden
    />
  )
}

export function CouncilBird({ size }: { size?: number }) {
  const ref = usePixelLoop(32, 36, (ctx) => drawCouncilBird(ctx), false)
  return (
    <canvas
      ref={ref}
      className="seat-avatar public-hood council-bird"
      width={32}
      height={36}
      style={size ? { width: size, height: size } : undefined}
      aria-hidden
    />
  )
}

export function EmptySeatMark() {
  const ref = usePixelLoop(24, 20, (ctx) => drawEmptySeat(ctx), false)
  return (
    <canvas
      ref={ref}
      className="empty-seat-mark"
      width={24}
      height={20}
      aria-hidden
    />
  )
}
