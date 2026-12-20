import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MAP_MOODS, type MapMood } from './mapTiles'
import {
  MAP_H,
  MAP_W,
  drawMapBase,
  drawMapFinish,
  type MapDrawCell,
} from './mockArt'

type BoardProps = {
  cells: MapDrawCell[]
  mood: MapMood
  frame: number
  playing: boolean
  grid: boolean
  children: ReactNode
}

export function MapBoard({
  cells,
  mood,
  frame,
  playing,
  grid,
  children,
}: BoardProps) {
  const baseRef = useRef<HTMLCanvasElement>(null)
  const finishRef = useRef<HTMLCanvasElement>(null)
  const [imageTick, setImageTick] = useState(0)
  const tick = playing ? frame : frame

  useEffect(() => {
    const base = baseRef.current
    const finish = finishRef.current
    const baseCtx = base?.getContext('2d')
    const finishCtx = finish?.getContext('2d')
    if (!baseCtx || !finishCtx) return
    const bump = () => setImageTick((n) => n + 1)
    drawMapBase(baseCtx, cells, tick, grid, bump)
    drawMapFinish(finishCtx, cells, mood, tick)
  }, [cells, mood, tick, grid, imageTick])

  return (
    <div
      className="board pixel-board ps-mock-board"
      data-ps-map-mood={mood}
      data-ps-map-playing={playing ? 'true' : 'false'}
    >
      <canvas
        ref={baseRef}
        className="ps-map-art"
        width={MAP_W}
        height={MAP_H}
        aria-hidden
      />
      {children}
      <canvas
        ref={finishRef}
        className="ps-map-finish"
        width={MAP_W}
        height={MAP_H}
        aria-hidden
      />
    </div>
  )
}

type AtmosphereProps = {
  mood: MapMood
  canEdit: boolean
  onMood?: (mood: MapMood) => void
  playing: boolean
  onToggle: () => void
  grid: boolean
  onGrid?: () => void
}

export function MapAtmosphere({
  mood,
  canEdit,
  onMood,
  playing,
  onToggle,
  grid,
  onGrid,
}: AtmosphereProps) {
  const current = MAP_MOODS.find((item) => item.id === mood)?.label ?? 'Dzień'
  return (
    <div className="ps-map-atmosphere">
      <span className="ps-map-atmosphere-label">Atmosfera</span>
      <div className="ps-map-atmosphere-row" role="group" aria-label="Atmosfera">
        {canEdit
          ? MAP_MOODS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={'ps-map-aux-btn' + (item.id === mood ? ' is-permit-on' : '')}
                aria-pressed={item.id === mood}
                onClick={() => onMood?.(item.id)}
              >
                {item.label}
              </button>
            ))
          : <span className="ps-map-atmosphere-now">{current}</span>}
        {onGrid ? (
          <button
            type="button"
            className={'ps-map-aux-btn' + (grid ? ' is-permit-on' : '')}
            aria-pressed={grid}
            onClick={onGrid}
          >
            Siatka
          </button>
        ) : null}
        <button
          type="button"
          className="ps-map-motion"
          aria-pressed={!playing}
          onClick={onToggle}
        >
          {playing ? 'Zatrzymaj animacje' : 'Wznów animacje'}
        </button>
      </div>
      <small className="ps-map-motion-status">
        {playing ? 'Animacje włączone' : 'Animacje zatrzymane'}
      </small>
    </div>
  )
}
