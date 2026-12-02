/**
 * Sweet cream pixel-cat for BezaSpace `/`.
 * Crawls and plays along the bottom strip (below copy); optional tap → purr.
 * prefers-reduced-motion → quiet static sit (no walk/hop).
 */

import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'

const PIXEL = 1

/** Soft cream + blush palette (matches brand cream on ink). */
const COLORS: Record<string, string> = {
  '#': '#f2e6d4', // cream body
  '@': '#d2c0a8', // soft shade
  e: '#241e1c', // eye
  w: '#fffaf6', // eye shine
  p: '#ec9aa4', // pink nose / ear
  b: '#f4beba', // blush
}

/**
 * Side-view walk frames (22×13). Facing right.
 * `#` cream · `@` shade · `e` eye · `w` shine · `p` pink · `b` blush
 */
const WALK_FRAMES: string[] = [
  `
.............##.......
............#@@#......
...........#@pp@#.....
..........#@####@#....
.........#@#ew###@#...
...##...#@#b#p#b#@#...
..#@@#...#@@@@@@@@#...
..#@@@#####@@@@@@#....
..#@#@@@@@@@@@@@#.....
...#@@@@@@@@@@@@@#....
....#@@##@@@##@@@#....
......#.#@@#..#@#.....
......#...#....#......
`.trim(),
  `
.............##.......
............#@@#......
...........#@pp@#.....
..........#@####@#....
.........#@#ew###@#...
...##...#@#b#p#b#@#...
..#@@#...#@@@@@@@@#...
..#@@@#####@@@@@@#....
..#@#@@@@@@@@@@@#.....
...#@@@@@@@@@@@@@#....
....#@@##@@@##@@@#....
.......##@@#..##......
........#.#...#.......
`.trim(),
  `
.............##.......
............#@@#......
...........#@pp@#.....
..........#@####@#....
.........#@#ew###@#...
...##...#@#b#p#b#@#...
..#@@#...#@@@@@@@@#...
..#@@@#####@@@@@@#....
..#@#@@@@@@@@@@@#.....
...#@@@@@@@@@@@@@#....
....#@@##@@@##@@@#....
.......##@##..#@#.....
........#.#....#......
`.trim(),
  `
..............##......
.............#@@#.....
............#@pp@#....
...........#@####@#...
..........#@#ew###@#..
...##..#@#b#p#b#@#....
..#@@###@@@@@@@@#.....
..#@@####@@@@@@#......
...#@@@@@@@@@@@#......
..#@@@@@@@@@@@@@#.....
...#@@##@@@##@@@#.....
.......##@@#..##......
........##..##........
`.trim(),
]

/** Loaf / sit — paws tucked. */
const SIT_FRAME = `
.............##.......
............#@@#......
...........#@pp@#.....
..........#@####@#....
.........#@#ew###@#...
........#@#b#p#b#@#...
.......#@@@@@@@@@@@#..
......#@@@@@@@@@@@@@#.
.....#@@##@@@@@@@##@@#
.....#@#..@@@@@@@..#@#
......##...#####...##.
`.trim()

/** Long stretch — front paws out, back arched low. */
const STRETCH_FRAME = `
................##....
...............#@@#...
..............#@pp@#..
.............#@####@#.
....##......#@#ew###@#
...#@@#....#@#b#p#b#@#
..#@@@######@@@@@@@@#.
.#@@@@@@@@@@@@@@@@@@#.
.#@@##@@@##@@@##@@@#..
..#.#..#.#..#.#..#.#..
`.trim()

/** Bat — one paw raised toward a mote. */
const BAT_FRAME = `
.............##.......
............#@@#......
...........#@pp@#.....
..........#@####@#....
.........#@#ew###@#...
...##...#@#b#p#b#@#...
..#@@#...#@@@@@@@@#...
..#@@@#####@@@@@@#....
..#@#@@@@@@@@@@@#.....
...#@@@@@@@@@@@@@#....
....#@@##@@@##@@@#....
......#.#@@#.####.....
......#...#...........
`.trim()

const FRAME_W = 22
const FRAME_H = 13

function frameToRects(ascii: string, keyPrefix: string): ReactElement[] {
  const rows = ascii
    .split('\n')
    .map((line) => line.replace(/\s/g, ''))
    .filter(Boolean)
  const rects: ReactElement[] = []
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      const fill = COLORS[ch]
      if (!fill) continue
      rects.push(
        <rect
          key={`${keyPrefix}-${x}-${y}`}
          x={x * PIXEL}
          y={y * PIXEL}
          width={PIXEL}
          height={PIXEL}
          fill={fill}
        />,
      )
    }
  })
  return rects
}

function CatSvg({
  ascii,
  keyPrefix,
  className,
}: {
  ascii: string
  keyPrefix: string
  className?: string
}) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${FRAME_W} ${FRAME_H}`}
      width={72}
      height={42}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {frameToRects(ascii, keyPrefix)}
    </svg>
  )
}

/** Decorative cat — click/tap is a soft Easter egg, not required UX. */
export function RoamingCat() {
  const [purr, setPurr] = useState(false)
  const purrTimer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (purrTimer.current != null) window.clearTimeout(purrTimer.current)
    }
  }, [])

  const onPurr = useCallback(() => {
    setPurr(true)
    if (purrTimer.current != null) window.clearTimeout(purrTimer.current)
    purrTimer.current = window.setTimeout(() => setPurr(false), 700)
  }, [])

  return (
    <div className="site-roaming-cat" aria-hidden="true">
      <span className="site-roaming-cat-mote" />
      <div className="site-roaming-cat-walker">
        <button
          type="button"
          className={
            purr ? 'site-roaming-cat-hit is-purr' : 'site-roaming-cat-hit'
          }
          tabIndex={-1}
          aria-hidden="true"
          onClick={onPurr}
        >
          <span className="site-roaming-cat-pose site-roaming-cat-pose--walk">
            {WALK_FRAMES.map((frame, i) => (
              <CatSvg
                key={i}
                ascii={frame}
                keyPrefix={`w${i}`}
                className={`site-roaming-cat-frame site-roaming-cat-frame--${i}`}
              />
            ))}
          </span>
          <span className="site-roaming-cat-pose site-roaming-cat-pose--sit">
            <CatSvg
              ascii={SIT_FRAME}
              keyPrefix="sit"
              className="site-roaming-cat-still"
            />
          </span>
          <span className="site-roaming-cat-pose site-roaming-cat-pose--stretch">
            <CatSvg
              ascii={STRETCH_FRAME}
              keyPrefix="stretch"
              className="site-roaming-cat-still"
            />
          </span>
          <span className="site-roaming-cat-pose site-roaming-cat-pose--bat">
            <CatSvg
              ascii={BAT_FRAME}
              keyPrefix="bat"
              className="site-roaming-cat-still"
            />
          </span>
        </button>
      </div>
    </div>
  )
}
