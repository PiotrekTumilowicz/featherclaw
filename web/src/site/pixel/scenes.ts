/** Pixel scenes from BezaSpace UI v10. Native resolution, 16-color palette. */

export const PALETTE = [
  '#0c0e12',
  '#1b2431',
  '#42566a',
  '#97afba',
  '#e8e2d6',
  '#ffba64',
  '#cb4357',
  '#ed7842',
  '#ff83a6',
  '#9a8ac2',
  '#593a76',
  '#66d4db',
  '#206264',
  '#47945c',
  '#b2cd64',
  '#865039',
] as const

const [ink, deep, slate, mist, paper, gold] = PALETTE

type Ctx = CanvasRenderingContext2D

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

const CAT = [
  '   ##              ##   ',
  '   # #            # #   ',
  '   #  ##        ##  #   ',
  '   #    ########    #   ',
  '   #                #   ',
  '  #                  #  ',
  '  #                  #  ',
  ' #                    # ',
  ' #   GG          GG   # ',
  ' #    GGG      GGG    # ',
  ' #     GG      GG     # ',
  ' #                    # ',
  '###        ##        ###',
  '  #                  #  ',
  '## #                # ##',
  '    ##            ##    ',
  '      ###      ###      ',
  '         ######         ',
]

export function drawCat(ctx: Ctx) {
  ctx.clearRect(0, 0, 24, 24)
  CAT.forEach((row, y) => {
    ;[...row].forEach((mark, x) => {
      if (mark === ' ') return
      rect(ctx, x, y + 3, 1, 1, mark === 'G' ? gold : paper)
    })
  })
}

function kitty(ctx: Ctx, x: number, y: number, color: string, tick: number) {
  rect(ctx, x + 4, y + 4, 12, 8, color)
  rect(ctx, x + 5, y + 11, 10, 7, color)
  for (let n = 0; n < 4; n++) {
    rect(ctx, x + 4, y + n, n + 1, 1, color)
    rect(ctx, x + 15 - n, y + n, n + 1, 1, color)
  }
  rect(ctx, x + 13, y + 16, 6, 2, color)
  rect(ctx, x + 18, y + 12, 2, 5, color)
  for (const u of [6, 12]) rect(ctx, x + u, y + 7, 2, tick % 53 === 50 ? 1 : 2, gold)
}

export function drawPano(ctx: Ctx, tick: number) {
  let seed = 80
  const rand = (n: number) =>
    Math.floor((seed = (seed * 16807) % 2147483647) / 2147483647 * n)
  rect(ctx, 0, 0, 360, 87, ink)
  for (let i = 0; i < 75; i++) {
    const x = rand(360)
    const y = rand(46)
    rect(ctx, x, y, 1, 1, (i + tick) % 27 === 0 ? gold : slate)
  }
  for (let j = -15; j <= 15; j++) {
    const v = Math.round(Math.sqrt(225 - j * j))
    rect(ctx, 251 - v, 25 + j, v * 2, 1, gold)
  }
  for (let i = 0; i < 18; i++) {
    rect(ctx, (i * 97 + Math.floor(tick / 5)) % 390 - 30, 20 + rand(24), rand(35) + 10, 1, deep)
  }
  for (let l = 0; l < 2; l++) {
    for (let x = 0; x < 360; x++) {
      const y = Math.floor(
        38 + l * 12 + Math.sin(x * 0.027 + l) * 10 + Math.abs((x % 52) - 26) * 0.46 + rand(3),
      )
      rect(ctx, x, y, 1, 87 - y, l ? deep : slate)
    }
  }
  const house = (x: number, y: number, w: number, h: number) => {
    rect(ctx, x, y, w, h, ink)
    for (let n = 0; n < 8; n++) rect(ctx, x - n + 5, y - 7 + n, w + n * 2 - 10, 1, ink)
    for (let a = x + 2; a < x + w - 2; a += 4) {
      for (let b = y + 2; b < y + h - 2; b += 5) rect(ctx, a, b, 2, 2, rand(3) ? deep : gold)
    }
  }
  for (let x = 118; x < 299; x += 13) {
    const h = rand(10) + 5
    house(x, 65 - h, 14, h)
  }
  house(174, 30, 13, 35)
  house(164, 41, 12, 24)
  rect(ctx, 180, 13, 1, 13, ink)
  rect(ctx, 181, 13, 9, 4, gold)
  rect(ctx, 0, 65, 360, 22, deep)
  for (let n = 0; n < 160; n++) {
    const x = rand(360)
    rect(ctx, x, 65 + rand(22), rand(7) + 1, 1, Math.abs(x - 251) < rand(24) ? gold : slate)
  }
  for (let x = 0; x < 360; x += 5) {
    const h = Math.floor(4 + Math.max(0, 120 - x, x - 285) * 0.4) + rand(10)
    if (x > 130 && x < 295) continue
    for (let j = 0; j < h; j++) {
      const w = Math.floor(j * 0.17 + (j % 7) * 0.4)
      rect(ctx, x - w, 69 - h + j, w * 2 + 1, 1, ink)
    }
  }
  for (let x = 0; x < 360; x++) {
    rect(ctx, x, Math.floor(85 - Math.max(0, 134 - x, x - 300) * 0.15), 1, 30, ink)
  }
  kitty(ctx, 98, 57, ink, tick)
  rect(ctx, 96, 74, 25, 9, ink)
  rect(ctx, 111, 73, 6, 1, slate)
  for (let i = 0; i < 4; i++) {
    const x = 100 + ((i * 43 + Math.floor(tick / 2)) % 182)
    const y = 13 + ((i * 11) % 21)
    const col = Math.hypot(x - 251, y - 25) < 15 ? ink : mist
    rect(ctx, x, y, 2, 1, col)
    rect(ctx, x - 2, y - 1 - ((tick + i) % 2), 2, 1, col)
    rect(ctx, x + 2, y - 1 - ((tick + i) % 2), 2, 1, col)
  }
}

const GUSTAW = [
  '   aaaa',
  '  abbbba',
  ' abbbbbaa',
  ' abaaaaaa',
  ' abseesaa',
  ' abbssbba',
  '  abbbba',
  ' d abba d',
  ' dcbccbad',
  '  bacab',
  '  aa aa',
  '  bb bb',
]

function mage(ctx: Ctx, x: number, y: number) {
  const lines = [
    '      vv       ',
    '     vhvv    c ',
    '    vvvvvv  cwc',
    '    hvghhh   c ',
    '   hvhhhhhh  b ',
    '    hfhhfh   b ',
    '    heffeh   b ',
    '    hffffh   b ',
    '   hhvcvhhh  b ',
    '   hvvvvvlhffb ',
    '   hvvgvvvh  b ',
    '    vlvvlv   b ',
    '   vllvvvlv  b ',
    '  vvvvgvvvvv b ',
    '    hh  hh   b ',
  ]
  const cols: Record<string, string> = {
    h: '#151428',
    p: '#373057',
    v: '#7350ab',
    l: '#bc8ce3',
    g: '#ffc16d',
    f: '#f4b597',
    e: '#20172d',
    c: '#62edec',
    d: '#673950',
    r: '#bd5161',
    w: '#fff4db',
    b: '#b97c4b',
    t: '#dc8678',
  }
  lines.forEach((row, a) => {
    ;[...row].forEach((q, b) => {
      if (cols[q]) rect(ctx, x + 2 * b, y + 2 * a, 2, 2, cols[q])
    })
  })
}

export function drawBanner(ctx: Ctx, mode: 1 | 2 | 3, tick: number) {
  let seed = 144 + mode
  const r = (n: number) =>
    Math.floor((seed = (seed * 16807) % 2147483647) / 2147483647 * n)
  const [black, navy, grey, blue, white, yellow, red, orange, , , violet, , , , , brown] =
    PALETTE
  const sun = (x: number, y: number, radius: number, color: string) => {
    for (let j = -radius; j <= radius; j++) {
      const w = Math.round(Math.sqrt(radius * radius - j * j))
      rect(ctx, x - w, y + j, 2 * w + 1, 1, color)
    }
  }
  if (mode === 3) {
    rect(ctx, 0, 0, 320, 80, '#000000')
    const block = (x: number, y: number, w: number, h: number) => {
      for (let j = 0; j < w; j += 3) {
        const v = r(4)
        rect(ctx, x + j, y, 3, 2 + v, '#008751')
        rect(ctx, x + j, y, 2, 1 + r(2), '#00e436')
        rect(ctx, x + j, y + 3 + v, 2, 2, r(2) ? '#5f574f' : '#353345')
        for (let n = 7; n < h; n += 4) {
          if (r(3)) rect(ctx, x + j, y + n + r(3), 2, 2, r(2) ? '#27233b' : '#5f574f')
        }
      }
    }
    block(18, 45, 38, 12)
    block(92, 30, 31, 9)
    block(195, 40, 47, 14)
    block(276, 58, 39, 13)
    for (let j = 0; j < 10; j++) {
      rect(ctx, 227, 54 + j * 3, 11, 3, '#ab5236')
      rect(ctx, 227 + r(4), 54 + j * 3, 3, 2, '#ffa300')
      rect(ctx, 227, 54 + j * 3, 2, 1, '#ffec27')
    }
    for (const x of [198, 205]) {
      rect(ctx, x, 34, 1, 6, '#008751')
      rect(ctx, x - 1, 33, 3, 2, '#29adff')
      rect(ctx, x, 33, 1, 1, '#ffec27')
    }
    for (let n = 0; n < 3; n++) {
      const x = 189 + n * 19
      const y = 9 + Math.round(Math.sin(tick * 0.4 + n))
      rect(ctx, x, y + 2, 7, 9, '#1d2b53')
      rect(ctx, x + 2, y, 4, 10, '#29adff')
      rect(ctx, x + 1, y + 4, 3, 8, '#83769c')
      rect(ctx, x + 2, y + 5, 2, 6, '#fff1e8')
    }
    const y = 27 + (tick % 6 < 3 ? 1 : 0)
    rect(ctx, 214, 35, 2, 5, '#ffa300')
    rect(ctx, 210, y + 3, 10, 7, '#29adff')
    rect(ctx, 213, y, 8, 7, '#29adff')
    rect(ctx, 209, y + 4, 7, 5, '#1d2b53')
    rect(ctx, 216, y + 1, 4, 4, '#fff1e8')
    rect(ctx, 218, y + 2, 2, 2, '#000000')
    rect(ctx, 220, y + 4, 4, 2, '#ffa300')
    rect(ctx, 206, y + 3, 4, 2, '#29adff')
    for (const x of [48, 148, 262]) rect(ctx, x, 13 + (x % 19), 1, 1, '#83769c')
    return
  }
  rect(ctx, 0, 0, 320, 80, black)
  if (mode === 1) {
    for (let j = 0; j < 70; j++) {
      const v = Math.round(Math.sqrt(4900 - j * j))
      rect(ctx, 160 - v, 70 - j, 2 * v, 1, j < 22 ? grey : navy)
    }
    sun(160, 27, 19, yellow)
    for (let x = 0; x < 320; x += 13) {
      const h = r(27) + 13
      rect(ctx, x, 71 - h, 12, h, black)
      for (let n = 0; n < 2; n++) rect(ctx, x + 3 + n * 5, 75 - h, 2, 3, r(2) ? orange : navy)
    }
    for (const x of [82, 228]) {
      rect(ctx, x, 0, 10, 70, black)
      rect(ctx, x - 3, 0, 16, 6, grey)
      rect(ctx, x - 3, 58, 16, 6, grey)
    }
    for (let i = 0; i < 5; i++) {
      const x = 60 + i * 50
      const y = [45, 35, 43, 35, 45][i] + (tick % 14 === i ? 1 : 0)
      const d = i > 2 ? -1 : 1
      sun(x, y, 10, grey)
      sun(x, y, 9, black)
      sun(x, y + 17, 13, navy)
      rect(ctx, x - 7, y - 9, 11, 3, black)
      rect(ctx, x + 3 * d - 1, y - 2, 3, 2, i === 2 ? red : paper)
      for (let j = 0; j < 5; j++) rect(ctx, x + (9 + j) * d - 2, y + j, 5, 1, i === 2 ? orange : grey)
      for (let j = 0; j < 6; j++) rect(ctx, x - 7 + j, y + 10 + j, 15 - 2 * j, 2, i === 2 ? red : violet)
    }
    rect(ctx, 0, 64, 320, 16, brown)
    rect(ctx, 0, 64, 320, 2, orange)
    for (const x of [78, 124, 170, 216]) {
      rect(ctx, x, 66, 21, 11, black)
      rect(ctx, x + 1, 67, 19, 8, white)
      rect(ctx, x + 8, 68, 5, 6, x === 170 ? red : navy)
    }
    for (const x of [35, 277]) {
      rect(ctx, x, 42, 6, 27, white)
      sun(x + 3, 39, 3, orange)
      rect(ctx, x + 2, 34 + r(2), 2, 7, yellow)
      rect(ctx, x + 2, 35 + (tick % 3), 2, 4, white)
    }
    return
  }
  for (let y = 0; y < 64; y += 8) {
    for (let x = -(y % 16); x < 320; x += 16) rect(ctx, x, y, 15, 7, r(5) ? navy : grey)
  }
  for (const x of [67, 161, 256]) {
    sun(x, 32, 28, grey)
    sun(x, 32, 23, black)
    rect(ctx, x - 23, 32, 47, 36, black)
  }
  for (const x of [14, 108, 205, 296]) {
    rect(ctx, x, 4, 12, 65, grey)
    for (const y of [2, 12, 55, 62]) rect(ctx, x - 3, y, 18, 4, blue)
    rect(ctx, x + 4, 28, 4, 17, brown)
    sun(x + 5, 25, 5, red)
    sun(x + 5, 23, 4, orange)
    rect(ctx, x + 4, 17 + (tick % 4), 3, 9, yellow)
  }
  rect(ctx, 0, 66, 320, 14, navy)
  for (let j = 0; j < 65; j++) rect(ctx, r(320), 67 + r(13), r(15) + 3, 1, grey)
  for (let j = 0; j < 4; j++) {
    const x = 144 + j * 9
    rect(ctx, x, 55, 8, 12, brown)
    rect(ctx, x, 54, 8, 2, yellow)
    rect(ctx, x, 61, 8, 2, orange)
  }
  rect(ctx, 159, 58, 6, 7, yellow)
  for (let i = 0; i < 12; i++) rect(ctx, 146 + r(32), 52 - ((tick + i * 3) % 23), 1, 2, yellow)
  for (const id of [0, 1]) {
    const x = id ? 222 : 63
    const y = 32 + Math.round(Math.sin(tick * 0.4 + id))
    if (id) mage(ctx, x, y)
    else {
      const cols: Record<string, string> = {
        a: black,
        b: brown,
        c: orange,
        d: white,
        e: yellow,
        s: '#efb887',
      }
      GUSTAW.forEach((row, a) => {
        ;[...row].forEach((q, b) => {
          if (cols[q]) rect(ctx, x + b * 3, y + a * 3, 3, 3, cols[q])
        })
      })
    }
  }
}

const ROOM = {
  ink: PALETTE[0],
  deep: PALETTE[1],
  slate: PALETTE[2],
  mist: PALETTE[3],
  paper: PALETTE[4],
  gold: PALETTE[5],
  red: PALETTE[6],
  orange: PALETTE[7],
  lilac: PALETTE[9],
  violet: PALETTE[10],
  teal: PALETTE[12],
  brown: PALETTE[15],
}

function disc(ctx: Ctx, cx: number, cy: number, radius: number, color: string) {
  for (let j = -radius; j <= radius; j++) {
    const w = Math.round(Math.sqrt(radius * radius - j * j))
    rect(ctx, cx - w, cy + j, w * 2 + 1, 1, color)
  }
}

function oval(
  ctx: Ctx,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
) {
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / ry) * (y / ry))))
    rect(ctx, cx - w, cy + y, w * 2 + 1, 1, color)
  }
}

/** Pokój rady: tawerna, kominek i okno. Rysunek dopasowuje się do proporcji sceny. */
export function drawTavernRoom(
  ctx: Ctx,
  tick: number,
  width = 320,
  height = 180,
) {
  const { ink, deep, slate, paper, gold, red, orange, violet, teal, brown } = ROOM
  const floorY = Math.round(height * 0.62)
  const wallH = floorY
  rect(ctx, 0, 0, width, height, ink)
  rect(ctx, 0, 0, width, wallH, deep)
  for (let y = 8; y < wallH - 8; y += 12) rect(ctx, 0, y, width, 1, slate)
  rect(ctx, 0, 0, width, 6, ink)
  rect(ctx, 0, floorY - 8, width, 8, brown)
  rect(ctx, 0, floorY - 8, width, 2, orange)

  const winW = Math.max(36, Math.round(width * 0.28))
  const winH = Math.max(28, Math.round(wallH * 0.48))
  const winX = Math.round((width - winW) / 2)
  const winY = Math.max(8, Math.round(wallH * 0.12))
  rect(ctx, winX - 3, winY - 3, winW + 6, winH + 6, ink)
  rect(ctx, winX, winY, winW, winH, slate)
  rect(ctx, winX + Math.round(winW / 2), winY, 2, winH, ink)
  rect(ctx, winX, winY + Math.round(winH / 2), winW, 2, ink)
  const moonR = Math.max(5, Math.round(Math.min(winW, winH) * 0.16))
  disc(ctx, winX + Math.round(winW / 2), winY + Math.round(winH * 0.42), moonR, gold)
  rect(ctx, winX + Math.round(winW * 0.62), winY + Math.round(winH * 0.28), Math.max(4, moonR), Math.max(6, moonR + 2), slate)
  rect(ctx, winX + 6, winY + 6, 1, 1, paper)
  rect(ctx, winX + winW - 8, winY + winH - 8, 1, 1, paper)

  const fireW = Math.max(28, Math.round(width * 0.2))
  const fireH = Math.max(36, Math.round(wallH * 0.62))
  const fireX = Math.max(4, Math.round(width * 0.04))
  const fireY = floorY - fireH - 2
  rect(ctx, fireX, fireY, fireW, fireH, brown)
  rect(ctx, fireX - 2, fireY - 3, fireW + 4, 5, orange)
  rect(ctx, fireX + 5, fireY + 8, fireW - 10, fireH - 12, ink)
  const flicker = tick % 6
  const flameX = fireX + Math.round(fireW * 0.32)
  rect(ctx, flameX, fireY + fireH - 28 - (flicker % 3), Math.round(fireW * 0.4), 22, red)
  rect(ctx, flameX + 3, fireY + fireH - 34 - (flicker % 2), Math.round(fireW * 0.24), 22, orange)
  rect(ctx, flameX + 6, fireY + fireH - 38 + (flicker % 3), 5, 14, gold)
  rect(ctx, flameX + 7, fireY + fireH - 28, 2, 6, paper)

  rect(ctx, 0, floorY, width, height - floorY, brown)
  for (let y = floorY + 6; y < height; y += 7) rect(ctx, 0, y, width, 1, deep)
  for (let x = 0; x < width; x += 32) rect(ctx, x, floorY, 1, height - floorY, deep)
  const glow = Math.min(width - 8, fireX + fireW + 36)
  rect(ctx, fireX + 8, floorY + 4, Math.max(24, glow - fireX), 3, orange)
  rect(ctx, fireX + 16, floorY + 8, Math.max(16, glow - fireX - 16), 2, gold)
  if (tick % 4 < 2) rect(ctx, fireX + 22, floorY + 11, 18, 1, orange)

  if (width >= 220) {
    const shelfX = width - Math.round(width * 0.22)
    rect(ctx, shelfX, Math.round(wallH * 0.22), Math.round(width * 0.18), 6, brown)
    rect(ctx, shelfX + 4, Math.round(wallH * 0.12), 8, 12, teal)
    rect(ctx, shelfX + 16, Math.round(wallH * 0.1), 7, 14, violet)
    rect(ctx, shelfX + 28, Math.round(wallH * 0.14), 10, 10, gold)
  }
}

/** Drewniany stół i świece. 200×120, przezroczyste tło. */
export function drawTavernTable(ctx: Ctx, tick: number) {
  const { ink, paper, gold, orange, brown } = ROOM
  ctx.clearRect(0, 0, 200, 120)
  oval(ctx, 100, 66, 92, 44, ink)
  oval(ctx, 100, 60, 88, 40, brown)
  oval(ctx, 100, 56, 74, 30, orange)
  oval(ctx, 100, 56, 66, 24, brown)
  for (const x of [56, 136]) {
    rect(ctx, x, 38, 7, 22, paper)
    const lift = tick % 4 === 0 ? 1 : 0
    rect(ctx, x + 1, 32 - lift, 5, 7, gold)
    rect(ctx, x + 2, 28 - lift, 3, 5, orange)
  }
}

/** Zakapturzony ptak przy stole. 32×36, bez ujawniania roli. */
export function drawCouncilBird(ctx: Ctx) {
  const { ink, deep, paper, gold, orange, lilac, violet, brown } = ROOM
  ctx.clearRect(0, 0, 32, 36)
  rect(ctx, 6, 16, 20, 14, violet)
  rect(ctx, 4, 20, 4, 8, violet)
  rect(ctx, 24, 20, 4, 8, violet)
  rect(ctx, 8, 29, 6, 3, deep)
  rect(ctx, 18, 29, 6, 3, deep)
  rect(ctx, 8, 4, 16, 16, violet)
  rect(ctx, 6, 8, 20, 10, violet)
  rect(ctx, 10, 2, 12, 4, violet)
  rect(ctx, 7, 6, 2, 10, deep)
  rect(ctx, 23, 6, 2, 10, lilac)
  rect(ctx, 10, 10, 12, 10, paper)
  rect(ctx, 12, 13, 3, 3, ink)
  rect(ctx, 18, 13, 3, 3, ink)
  rect(ctx, 15, 16, 3, 2, orange)
  rect(ctx, 14, 18, 5, 1, brown)
  rect(ctx, 14, 22, 4, 3, gold)
}

/** Puste miejsce przy stole. 24×20. */
export function drawEmptySeat(ctx: Ctx) {
  const { deep, slate, brown, orange } = ROOM
  ctx.clearRect(0, 0, 24, 20)
  rect(ctx, 3, 8, 18, 6, brown)
  rect(ctx, 4, 7, 16, 2, orange)
  rect(ctx, 5, 14, 3, 5, deep)
  rect(ctx, 16, 14, 3, 5, deep)
  rect(ctx, 6, 3, 12, 5, slate)
}
