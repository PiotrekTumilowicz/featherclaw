/**
 * Rysunek planszy z pas-snow-v4.html: teren, obiekty, światło i ruch.
 * Współrzędne są w pikselach makiety: pole 32×32, plansza 384×256.
 */

export const MAP_CELL = 32
export const MAP_COLS = 12
export const MAP_ROWS = 8
export const MAP_W = MAP_COLS * MAP_CELL
export const MAP_H = MAP_ROWS * MAP_CELL

export const MOCK_PROP_LABELS = [
  'Latarnia',
  'Skrzynia',
  'Beczka',
  'Drogowskaz',
  'Nagrobek',
  'Kryształ',
  'Grzyby',
  'Kwiaty',
  'Głaz',
  'Namiot',
  'Studnia',
  'Młyn',
  'Portal',
  'Kolce',
  'Ołtarz',
  'Księga',
] as const

export const MOCK_PROP_BLOCK = new Set([
  'mv-1',
  'mv-2',
  'mv-4',
  'mv-5',
  'mv-8',
  'mv-9',
  'mv-10',
  'mv-11',
  'mv-12',
  'mv-13',
  'mv-14',
])

const BRUSH_BY_TERRAIN: Record<string, number> = {
  grass: 0,
  water: 1,
  deepwater: 1,
  bridge: 2,
  tree: 3,
  path: 4,
  wall: 5,
  stonefloor: 6,
  cobble: 6,
  lava: 7,
}

const CLASSIC_OBJECT_PROP: Record<string, number> = {
  torch: 0,
  chest: 1,
  barrel: 2,
  sign: 3,
  gravestone: 4,
  crystal: 5,
  flower: 7,
  rock: 8,
  well: 10,
}

const MOOD_TINT: Record<string, string> = {
  morning: '#ffb97733',
  day: '#ffe59509',
  dusk: '#a23c542b',
  night: '#09134299',
  cave: '#090b1cca',
  winter: '#acd9f34d',
}

export type MapDrawCell = {
  x: number
  y: number
  terrainId: string
  terrainSrc?: string
  flipX?: boolean
  flipY?: boolean
  rot?: number
  objectId?: string
  objectSrc?: string
  hidden?: boolean
}

export function mockPropId(index: number): string {
  return 'mv-' + index
}

export function mockPropIndex(id: string | undefined): number | null {
  if (!id) return null
  if (id.startsWith('mv-')) {
    const n = Number(id.slice(3))
    return Number.isInteger(n) && n >= 0 && n < MOCK_PROP_LABELS.length ? n : null
  }
  return CLASSIC_OBJECT_PROP[id] ?? null
}

export function terrainBrush(id: string): number | null {
  return BRUSH_BY_TERRAIN[id] ?? null
}

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string | CanvasGradient,
) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

export function drawTerrainBrush(
  ctx: CanvasRenderingContext2D,
  k: number,
  x: number,
  y: number,
  seed: number,
) {
  let s = seed
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const base = ['#476c52', '#27617a', '#27617a', '#476c52', '#977b56', '#343b47', '#49505a', '#49505a']
  rect(ctx, x, y, 32, 32, base[k] ?? '#476c52')
  for (let n = 0; n < 65; n++) {
    rect(
      ctx,
      x + ~~(r() * 29),
      y + ~~(r() * 31),
      k === 1 ? 3 : 2,
      1,
      r() < 0.5 ? '#ffffff19' : '#06121e29',
    )
  }
  if (k === 1 || k === 2) {
    for (let a = 0; a < 6; a++) {
      rect(ctx, x + ~~(r() * 22), y + ~~(r() * 30), 3 + ~~(r() * 7), 1, '#82cbd6')
    }
  }
  if (k === 2) {
    rect(ctx, x, y + 3, 32, 27, '#402d2a')
    for (let i = 0; i < 32; i += 4) {
      rect(ctx, x + i, y + 4, 3, 23, i % 8 ? '#ba8650' : '#946239')
    }
    for (const j of [4, 25]) {
      rect(ctx, x, y + j, 32, 2, '#e1ab64')
      rect(ctx, x + 3, y + j - 1, 4, 4, '#553b29')
    }
  }
  if (k === 3) {
    rect(ctx, x + 3, y + 25, 26, 5, '#213d36')
    rect(ctx, x + 14, y + 19, 4, 12, '#694633')
    for (let j = 2; j >= 0; j--) {
      for (let a = 0; a < 9; a++) {
        const w = 2 + ~~(a * (0.8 + j * 0.25))
        const z = y + 2 + j * 7 + a
        rect(ctx, x + 16 - w, z, w * 2, 2, '#163d39')
        rect(ctx, x + 16 - w, z, w, 1, a < 3 ? '#a2c6ac' : '#528674')
      }
    }
  }
  if (k === 5 || k === 6) {
    for (let a = 0; a < 32; a += 8) {
      for (let b = 0; b < 32; b += 16) {
        rect(ctx, x + b, y + a, 15, 7, k === 5 ? '#222b36' : '#414854')
        rect(ctx, x + b, y + a, 14, 1, '#68717a')
      }
    }
  }
  if (k === 7) {
    rect(ctx, x + 9, y + 22, 15, 4, '#241d26')
    for (let j = 0; j < 4; j++) {
      rect(ctx, x + 10 + j * 2, y + 11 - j * 2, 12 - j * 3, 11 + j * 2, j % 2 ? '#ffcd56' : '#eb672d')
    }
  }
}

export function drawMockProp(
  ctx: CanvasRenderingContext2D,
  k: number,
  x: number,
  y: number,
  tick: number,
) {
  const a = '#372934'
  const b = '#ac6d3e'
  const d = '#a1a0a4'
  const e = '#ffce62'
  const f = '#66e2f5'
  const r = (u: number, v: number, w: number, h: number, c: string) =>
    rect(ctx, x + u, y + v, w, h, c)
  r(4, 26, 24, 3, '#19202a55')
  switch (k) {
    case 0:
      r(14, 6, 4, 22, a)
      r(10, 4, 12, 12, a)
      r(12, 6, 8, 7, e)
      r(14, 8, 4, 4, 'white')
      break
    case 1:
    case 2:
      r(5, 11, 22, 16, a)
      r(7, 12, 18, 14, b)
      for (const z of [14, 22]) r(5, z, 22, 2, d)
      if (k === 1) r(14, 16, 5, 6, e)
      break
    case 3:
      r(14, 7, 4, 21, a)
      r(4, 6, 22, 8, b)
      r(24, 8, 5, 4, b)
      r(8, 9, 10, 2, a)
      break
    case 4:
      r(8, 9, 16, 18, d)
      r(11, 5, 10, 6, d)
      r(15, 9, 2, 12, a)
      r(11, 13, 10, 2, a)
      break
    case 5:
    case 12:
      for (let j = 0; j < 12; j++) {
        const w = k === 5 ? Math.min(j + 1, 13 - j) : Math.round(10 * Math.sin((j / 11) * Math.PI))
        r(16 - w, 4 + j * 2, 2 * w, 2, k === 5 ? f : '#5a358f')
        r(16 - w, 4 + j * 2, 2, 2, '#fff')
        r(16 + w, 4 + j * 2, 2, 2, f)
      }
      break
    case 6:
    case 7:
      for (let j = 0; j < 3; j++) {
        r(7 + j * 8, 17 - (j % 2) * 6, 2, 9, k === 6 ? 'white' : '#8bc673')
        r(4 + j * 8, 14 - (j % 2) * 6, 8, 5, k === 6 ? '#ec5650' : '#f9b9ee')
        r(6 + j * 8, 15 - (j % 2) * 6, 2, 2, e)
      }
      break
    case 8:
      r(5, 17, 22, 10, a)
      r(9, 12, 14, 11, d)
      r(6, 19, 12, 6, '#697684')
      break
    case 9:
    case 10:
    case 11:
      r(6, 14, 20, 14, k === 10 ? d : '#dbb277')
      r(13, 17, 6, 11, a)
      for (let j = 0; j < 12; j++) {
        r(15 - j, 3 + j * 2, 2 + j * 2, 2, j < 6 ? '#9d4736' : k === 9 ? b : 'transparent')
      }
      if (k === 11) {
        for (let j = 0; j < 4; j++) {
          for (let n = 1; n < 14; n++) {
            const t = (j * Math.PI) / 2 + tick / 20
            r(
              14 + Math.round(n * Math.cos(t)),
              11 + Math.round(n * Math.sin(t)),
              3,
              3,
              n < 5 ? a : '#ffdf9c',
            )
          }
        }
      }
      break
    case 13:
      for (let j = 0; j < 3; j++) {
        for (let n = 0; n < 6; n++) r(7 + j * 9 - ~~(n / 2), 13 + n * 2, n + 1, 2, d)
      }
      break
    case 14:
      r(7, 15, 18, 12, d)
      r(4, 12, 24, 5, a)
      r(12, 8, 8, 5, f)
      break
    case 15:
      r(4, 10, 24, 16, a)
      r(6, 9, 20, 14, '#ead2a2')
      r(15, 9, 2, 15, b)
      for (let j = 12; j < 22; j += 3) r(8, j, 6, 1, a)
      break
  }
}

const imageCache = new Map<string, HTMLImageElement>()
const previewCache = new Map<string, string>()

export function cachedImage(src: string, onLoad: () => void): HTMLImageElement | null {
  const hit = imageCache.get(src)
  if (hit) return hit.complete && hit.naturalWidth ? hit : null
  const img = new Image()
  img.onload = onLoad
  img.src = src
  imageCache.set(src, img)
  return null
}

export function mockPropPreview(id: string): string {
  const cached = previewCache.get(id)
  if (cached) return cached
  const index = mockPropIndex(id)
  if (index == null || typeof document === 'undefined') return ''
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  ctx.imageSmoothingEnabled = false
  drawTerrainBrush(ctx, 0, 0, 0, 12)
  drawMockProp(ctx, index, 0, 0, 0)
  const url = canvas.toDataURL('image/png')
  previewCache.set(id, url)
  return url
}

export function terrainPreview(id: string): string | null {
  const brush = terrainBrush(id)
  if (brush == null || typeof document === 'undefined') return null
  const key = 't-' + id
  const cached = previewCache.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false
  drawTerrainBrush(ctx, brush, 0, 0, 12)
  const url = canvas.toDataURL('image/png')
  previewCache.set(key, url)
  return url
}

function drawImageCell(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  flipX?: boolean,
  flipY?: boolean,
  rot?: number,
) {
  ctx.save()
  ctx.translate(x + 16, y + 16)
  ctx.rotate(((rot ?? 0) * Math.PI) / 180)
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, -16, -16, 32, 32)
  ctx.restore()
}

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  rect(ctx, x - radius, y - radius, radius * 2, radius * 2, g)
  ctx.restore()
}

function isWaterBrush(id: string) {
  const brush = terrainBrush(id)
  return brush === 1 || brush === 2
}

export function drawMapBase(
  ctx: CanvasRenderingContext2D,
  cells: MapDrawCell[],
  tick: number,
  grid: boolean,
  onImage: () => void,
) {
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, MAP_W, MAP_H)
  const byKey = new Map(cells.map((cell) => [cell.x + ',' + cell.y, cell]))
  for (const cell of cells) {
    const x = cell.x * MAP_CELL
    const y = cell.y * MAP_CELL
    if (cell.hidden) {
      rect(ctx, x, y, MAP_CELL, MAP_CELL, '#030508')
      continue
    }
    const brush = terrainBrush(cell.terrainId)
    if (brush != null) {
      drawTerrainBrush(ctx, brush, x, y, (cell.y * MAP_COLS + cell.x) * 879 + 15)
    } else if (cell.terrainSrc) {
      const img = cachedImage(cell.terrainSrc, onImage)
      if (img) drawImageCell(ctx, img, x, y, cell.flipX, cell.flipY, cell.rot)
      else rect(ctx, x, y, MAP_CELL, MAP_CELL, '#3f4a3c')
    } else {
      drawTerrainBrush(ctx, 0, x, y, (cell.y * MAP_COLS + cell.x) * 879 + 15)
    }
    if (brush === 1) {
      for (const d of [0, 31]) {
        const nx = cell.x + (d ? 1 : -1)
        const neighbor = byKey.get(nx + ',' + cell.y)
        if (!neighbor || !isWaterBrush(neighbor.terrainId)) {
          rect(ctx, x + d, y, 1, 32, '#c7e4c4')
        }
      }
    }
    if (grid) {
      rect(ctx, x, y, 32, 1, '#10151d55')
      rect(ctx, x, y, 1, 32, '#10151d55')
    }
    if (!cell.objectId) continue
    const prop = mockPropIndex(cell.objectId)
    if (prop != null) {
      drawMockProp(ctx, prop, x, y, tick)
    } else if (cell.objectSrc) {
      const img = cachedImage(cell.objectSrc, onImage)
      if (img && img.naturalWidth === 32 && img.naturalHeight === 32) {
        ctx.drawImage(img, x, y)
      } else if (img) {
        drawImageCell(ctx, img, x, y)
      }
    }
  }
}

// Allocate once. A repaint of the same tick (including pause) must be identical.
const motes = Array.from({ length: 86 }, () => {
  const rand = Math.random
  const depth = rand()
  return {
    x: rand() * MAP_W, y: rand() * MAP_H, depth,
    phase: rand() * Math.PI * 2, wobble: 2 + rand() * 6,
    rate: 0.045 + rand() * 0.085,
    fall: 0.54 + depth * 1.65 + rand() * 0.32,
    drift: (rand() - 0.35) * 0.58,
    stride: MAP_W * (0.18 + rand() * 0.64),
  }
})

function wrapPixel(v: number, span: number) {
  return Math.floor(((v % span) + span) % span)
}

function drawMotes(ctx: CanvasRenderingContext2D, tick: number, snow: boolean) {
  const wind = 10 * Math.sin(tick * 0.023) + 4 * Math.sin(tick * 0.057)
  ctx.save()
  ctx.fillStyle = snow ? '#f5fbff' : '#ffe598'
  for (let i = 0; i < (snow ? motes.length : 15); i++) {
    const p = motes[i]
    const phase = p.phase + p.rate * tick
    const sway = p.wobble * Math.sin(phase)
    const s = p.depth > 0.72 ? 2 : 1
    let x = p.x + wind * (0.35 + p.depth) + sway
    let y = p.y
    if (snow) {
      // Change lanes in the invisible gap below the canvas.
      const distance = y + p.fall * tick + 1.7 * Math.sin(phase * 0.7)
      const lap = Math.floor(distance / (MAP_H + 6))
      y = distance - lap * (MAP_H + 6) - 3
      x += (p.fall * 0.41 + p.drift * 0.48) * tick + lap * p.stride
      ctx.globalAlpha = 0.28 + 0.64 * p.depth
    } else {
      x += p.drift * tick * 0.42
      y += p.wobble * Math.cos(phase * 0.53)
      ctx.globalAlpha = 0.27 + 0.21 * Math.sin(phase * 0.6)
    }
    ctx.fillRect(wrapPixel(x, MAP_W), Math.floor(y), s, s)
  }
  ctx.restore()
}


export function drawWindRain(ctx: CanvasRenderingContext2D, tick: number, storm = false) {
  const slope = (storm ? 0.62 : 0.34) + 0.075 * Math.sin(tick * 0.08)
  ctx.save()
  ctx.fillStyle = '#b3ddff'
  for (const p of motes) {
    const speed = 5 + p.fall * 3.2
    const d = p.y + speed * tick
    const lap = Math.floor(d / (MAP_H + 12))
    const y = Math.floor(d - lap * (MAP_H + 12)) - 11
    const x = p.x + lap * p.stride + speed * tick * (storm ? 0.62 : 0.34)
      + speed * 0.94 * (1 - Math.cos(tick * 0.08))
    ctx.globalAlpha = 0.24 + 0.48 * p.depth
    for (let i = 0; i < 3 + Math.floor(6 * p.depth); i++) {
      ctx.fillRect(wrapPixel(x + slope * i, MAP_W), y + i, 1, 1)
    }
  }
  ctx.restore()
}

export function drawMapFinish(
  ctx: CanvasRenderingContext2D,
  cells: MapDrawCell[],
  mood: string,
  tick: number,
) {
  ctx.clearRect(0, 0, MAP_W, MAP_H)
  ctx.imageSmoothingEnabled = false
  rect(ctx, 0, 0, MAP_W, MAP_H, MOOD_TINT[mood] ?? MOOD_TINT.day)
  for (const cell of cells) {
    if (cell.hidden) continue
    const x = cell.x * MAP_CELL
    const y = cell.y * MAP_CELL
    const brush = terrainBrush(cell.terrainId)
    const prop = mockPropIndex(cell.objectId)
    if (brush === 1) {
      rect(ctx, x + 6, y + ((tick + (cell.y * MAP_COLS + cell.x) * 7) % 29), 8, 1, '#aeefff99')
    }
    if (brush === 7 || prop === 0 || cell.objectId === 'torch' || cell.objectId === 'ps-146') {
      rect(ctx, x + 14, y + 10 - (tick % 5), 4, 7, '#fff282')
      glow(ctx, x + 16, y + 13, 43 + 3 * Math.sin(tick), '#ff85257f')
    }
    if (prop === 5 || prop === 12 || prop === 14 || cell.objectId === 'crystal' || cell.objectId === 'ps-129') {
      glow(ctx, x + 16, y + 16, 31 + 4 * Math.sin(tick / 3), '#28d3ff73')
    }
  }
  drawMotes(ctx, tick, mood === 'winter')
  for (const cell of cells) {
    if (!cell.hidden) continue
    rect(ctx, cell.x * MAP_CELL, cell.y * MAP_CELL, MAP_CELL, MAP_CELL, '#030508')
  }
}
