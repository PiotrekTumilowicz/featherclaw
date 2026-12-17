#!/usr/bin/env python3
"""Generate true top-down 16×16 tiles — organic (not H/V stripes), join-ready.

Carpet/water style: diagonal / isotropic fill so L corners look continuous.
Tiles with `joins` get a dark rim that the map editor crops against neighbors.

Run from repo root:
  python3 scripts/gen-topdown-tiles.py
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'web' / 'public' / 'tiles'
SIZE = 16


def C(r: int, g: int, b: int) -> tuple[int, int, int]:
    return (r, g, b)


def clamp(v: float) -> int:
    return max(0, min(255, int(v)))


def mix(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return tuple(clamp(a[i] + (b[i] - a[i]) * t) for i in range(3))  # type: ignore[return-value]


def hash2(x: float, y: float, s: float) -> float:
    n = math.sin((x * 127.1 + y * 311.7 + s * 74.7) * 12.9898) * 43758.5453
    return n - math.floor(n)


def value_noise(x: float, y: float, s: int) -> float:
    """Bilinear value noise — soft blotches, not stripes."""
    x0, y0 = math.floor(x), math.floor(y)
    fx, fy = x - x0, y - y0
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    v00 = hash2(x0, y0, s)
    v10 = hash2(x0 + 1, y0, s)
    v01 = hash2(x0, y0 + 1, s)
    v11 = hash2(x0 + 1, y0 + 1, s)
    return (
        v00 * (1 - fx) * (1 - fy)
        + v10 * fx * (1 - fy)
        + v01 * (1 - fx) * fy
        + v11 * fx * fy
    )


def fbm(x: float, y: float, s: int, octaves: int = 3) -> float:
    amp, freq, total, norm = 1.0, 1.0, 0.0, 0.0
    for i in range(octaves):
        total += value_noise(x * freq, y * freq, s + i * 17) * amp
        norm += amp
        amp *= 0.5
        freq *= 2.0
    return total / norm


def px(im: Image.Image, x: int, y: int, c: tuple[int, int, int], a: int = 255) -> None:
    if 0 <= x < SIZE and 0 <= y < SIZE:
        im.putpixel((x, y), (*c, a))


def new() -> Image.Image:
    return Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))


def rim(im: Image.Image, edge: tuple[int, int, int], inner: tuple[int, int, int] | None = None) -> None:
    """Dark frame for joins cropping (carpet-style)."""
    for y in range(SIZE):
        for x in range(SIZE):
            d = min(x, y, 15 - x, 15 - y)
            if d == 0:
                px(im, x, y, edge)
            elif d == 1 and inner is not None:
                cur = im.getpixel((x, y))
                px(im, x, y, mix((cur[0], cur[1], cur[2]), inner, 0.55))


def fill_organic(
    base: tuple[int, int, int],
    mid: tuple[int, int, int],
    hi: tuple[int, int, int],
    seed: int,
    scale: float = 0.28,
    contrast: float = 0.55,
) -> Image.Image:
    """Isotropic blotchy fill — tiles in every direction."""
    im = new()
    for y in range(SIZE):
        for x in range(SIZE):
            n = fbm(x * scale, y * scale, seed)
            n2 = fbm(x * scale * 1.7 + 3.1, y * scale * 1.7 - 1.4, seed + 9)
            t = (n - 0.5) * contrast + 0.5
            c = mix(base, hi, t) if t > 0.5 else mix(base, mid, t * 2)
            if n2 > 0.78:
                c = mix(c, hi, 0.4)
            elif n2 < 0.22:
                c = mix(c, base, 0.35)
            # faint diagonal weave so it isn't stripey
            if (x + y) % 5 == 0:
                c = mix(c, mid, 0.18)
            px(im, x, y, c)
    return im


def fill_diagonal_weave(
    base: tuple[int, int, int],
    thread: tuple[int, int, int],
    seed: int,
    step: int = 3,
) -> Image.Image:
    """Carpet-like diagonal weave — connects on L corners."""
    im = new()
    for y in range(SIZE):
        for x in range(SIZE):
            n = hash2(x, y, seed)
            diag = (x + y) % step
            anti = (x - y) % step
            if diag == 0:
                c = thread
            elif anti == 0:
                c = mix(base, thread, 0.45)
            else:
                c = mix(base, mix(base, (255, 255, 255), 0.08), n * 0.5)
            px(im, x, y, c)
    return im


def fill_wood_floor(
    board: tuple[int, int, int],
    grain: tuple[int, int, int],
    gap: tuple[int, int, int],
    seed: int,
) -> Image.Image:
    """
    Warm wood floor from above: soft blotches + short grain flecks.
    No H/V planks, no hard diagonal parquet; rim for carpet-style joins.
    """
    im = fill_organic(board, grain, mix(grain, (255, 255, 255), 0.14), seed, 0.26, 0.42)
    for y in range(SIZE):
        for x in range(SIZE):
            cur = im.getpixel((x, y))
            c = (cur[0], cur[1], cur[2])
            # short irregular grain dashes (not continuous stripes)
            n = hash2(x, y, seed + 1)
            if n > 0.82 and hash2(x + 1, y, seed + 2) > 0.45:
                c = mix(c, gap, 0.32)
            elif n < 0.18:
                c = mix(c, mix(grain, (255, 255, 255), 0.2), 0.28)
            # rare knot
            if hash2(x, y, seed + 3) > 0.96:
                c = mix(c, gap, 0.62)
            px(im, x, y, c)
    rim(im, mix(gap, (0, 0, 0), 0.45), gap)
    return im


def fill_house_topdown() -> Image.Image:
    """Bird's-eye cottage: peaked roof, eaves, chimney, south door."""
    im = fill_organic(C(48, 82, 44), C(68, 108, 56), C(96, 138, 76), 1, 0.32, 0.5)
    # timber wall footprint under eaves
    rect(im, 2, 3, 13, 13, C(118, 86, 52), C(64, 44, 28))
    # peaked roof (lighter at ridge y=7, darker toward eaves)
    for y in range(3, 13):
        for x in range(2, 14):
            dist = abs(y - 7) / 5.0
            # slight left/right roof slope shading
            side = abs(x - 8) / 8.0
            c = mix(C(186, 104, 82), C(118, 54, 44), dist * 0.7 + side * 0.3)
            # shingle flecks
            if (x + y * 2) % 4 == 0:
                c = mix(c, C(84, 36, 30), 0.28)
            elif hash2(x, y, 44) > 0.78:
                c = mix(c, C(210, 140, 110), 0.25)
            px(im, x, y, c)
    # ridge
    for x in range(2, 14):
        px(im, x, 7, C(62, 32, 26))
    # eaves shadow
    for x in range(2, 14):
        px(im, x, 3, mix(C(92, 48, 40), C(40, 24, 18), 0.4))
        px(im, x, 12, mix(C(92, 48, 40), C(40, 24, 18), 0.5))
    # chimney NW
    rect(im, 10, 4, 13, 7, C(120, 118, 122), C(56, 54, 58))
    px(im, 11, 4, C(70, 68, 72))
    px(im, 12, 4, C(70, 68, 72))
    # south door on wall under eaves
    rect(im, 6, 12, 9, 13, C(64, 42, 28), C(36, 24, 16))
    px(im, 7, 12, C(150, 110, 70))
    px(im, 8, 12, C(150, 110, 70))
    return im


def fill_cave() -> Image.Image:
    """Dark cave floor — rocky blotches, soft nubs, join rim."""
    im = fill_organic(C(26, 28, 34), C(46, 50, 58), C(70, 76, 86), 55, 0.32, 0.5)
    # irregular rock nubs (not diamond sparkles)
    for cx, cy, r, col in [
        (4, 5, 2, C(58, 62, 70)),
        (11, 4, 2, C(66, 70, 78)),
        (7, 10, 2, C(52, 56, 64)),
        (12, 11, 1, C(74, 78, 86)),
        (3, 11, 1, C(48, 50, 56)),
    ]:
        circle(im, cx, cy, r, col, C(20, 22, 26))
    # damp patch
    for y in range(6, 10):
        for x in range(8, 12):
            if hash2(x, y, 61) > 0.4:
                cur = im.getpixel((x, y))
                px(im, x, y, mix((cur[0], cur[1], cur[2]), C(36, 48, 58), 0.35))
    rim(im, C(12, 14, 18), C(28, 30, 36))
    return im


def fill_water(deep, mid, hi, seed):
    im = new()
    for y in range(SIZE):
        for x in range(SIZE):
            # diagonal ripples + soft noise (same family as carpet)
            w = 0.5 + 0.5 * math.sin((x + y) * 0.55 + seed * 0.15)
            w2 = 0.5 + 0.5 * math.sin((x - y) * 0.4 + 1.2)
            n = fbm(x * 0.22, y * 0.22, seed)
            t = w * 0.4 + w2 * 0.25 + n * 0.35
            c = hi if t > 0.72 else mid if t > 0.4 else deep
            px(im, x, y, c)
    return im


def fill_cobble(base, stone, edge, seed):
    im = fill_organic(base, mix(base, stone, 0.45), stone, seed, scale=0.35, contrast=0.4)
    blobs = [(4, 4, 3), (11, 5, 3), (7, 10, 3), (12, 12, 2), (3, 12, 2), (9, 3, 2)]
    for cx, cy, r in blobs:
        for y in range(cy - r, cy + r + 1):
            for x in range(cx - r, cx + r + 1):
                if 0 <= x < 16 and 0 <= y < 16:
                    d = math.hypot(x - cx, y - cy) / r
                    if d <= 1:
                        c = edge if d > 0.75 else mix(stone, base, hash2(x, y, seed) * 0.3)
                        px(im, x, y, c)
    return im


def fill_flagstone(mortar, a, b, seed):
    """Irregular flagstones — broken edges, not a strict grid."""
    im = fill_organic(a, b, mix(b, (255, 255, 255), 0.1), seed, 0.4, 0.35)
    # cracked seams along noisy paths
    for y in range(SIZE):
        for x in range(SIZE):
            crack = abs(fbm(x * 0.4, y * 0.4, seed + 4) - 0.5)
            if crack < 0.04:
                px(im, x, y, mortar)
            elif crack < 0.07:
                cur = im.getpixel((x, y))
                px(im, x, y, mix((cur[0], cur[1], cur[2]), mortar, 0.4))
    return im


def fill_wall():
    im = fill_organic(C(70, 74, 80), C(88, 92, 98), C(110, 114, 120), 41, 0.45, 0.35)
    rim(im, C(36, 38, 42), C(56, 58, 62))
    return im


def circle(im, cx, cy, r, fill, edge=None):
    for y in range(cy - r - 1, cy + r + 2):
        for x in range(cx - r - 1, cx + r + 2):
            if 0 <= x < 16 and 0 <= y < 16:
                d = math.hypot(x - cx, y - cy)
                if d <= r + 0.15:
                    c = edge if edge is not None and d > r - 0.9 else fill
                    px(im, x, y, c)


def rect(im, x0, y0, x1, y1, fill, edge=None):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= x < 16 and 0 <= y < 16:
                if edge is not None and (x in (x0, x1) or y in (y0, y1)):
                    px(im, x, y, edge)
                else:
                    px(im, x, y, fill)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    tiles: dict[str, Image.Image] = {}

    # —— organic grounds (no H/V stripes) ——
    tiles['grass'] = fill_organic(C(48, 82, 44), C(68, 108, 56), C(96, 138, 76), 1, 0.32, 0.5)
    tiles['ground'] = fill_organic(C(86, 64, 42), C(112, 86, 56), C(140, 110, 72), 2, 0.3, 0.45)
    tiles['dirt'] = fill_organic(C(72, 54, 38), C(98, 74, 48), C(120, 92, 62), 3, 0.34, 0.4)
    tiles['path'] = fill_cobble(C(118, 100, 70), C(168, 148, 108), C(84, 70, 48), 4)
    tiles['sand'] = fill_organic(C(168, 148, 104), C(194, 172, 124), C(220, 200, 150), 5, 0.26, 0.3)
    tiles['snow'] = fill_organic(C(198, 208, 216), C(228, 234, 238), C(250, 252, 255), 6, 0.24, 0.25)
    tiles['ice'] = fill_organic(C(140, 180, 200), C(176, 208, 224), C(220, 238, 246), 7, 0.3, 0.35)
    # ice cracks diagonal
    for y in range(SIZE):
        for x in range(SIZE):
            if abs((x - y) % 7) == 0 and hash2(x, y, 7) > 0.4:
                px(tiles['ice'], x, y, mix(C(140, 180, 200), C(255, 255, 255), 0.45))

    # wood / deck: organic + diagonal grain (carpet family), not stripes
    tiles['wood'] = fill_wood_floor(C(118, 84, 50), C(148, 110, 68), C(68, 46, 28), 8)
    tiles['shipdeck'] = fill_wood_floor(C(92, 68, 42), C(120, 90, 56), C(50, 36, 24), 9)

    tiles['stonefloor'] = fill_flagstone(C(52, 54, 58), C(108, 112, 118), C(128, 132, 138), 10)
    rim(tiles['stonefloor'], C(40, 42, 46), C(60, 62, 66))
    tiles['cobble'] = fill_cobble(C(72, 74, 78), C(128, 130, 134), C(48, 50, 54), 11)

    tiles['carpet'] = fill_diagonal_weave(C(112, 36, 40), C(150, 70, 48), 12, step=3)
    rim(tiles['carpet'], C(70, 22, 26), C(100, 40, 36))

    tiles['farm'] = fill_organic(C(110, 98, 52), C(132, 118, 64), C(154, 140, 80), 13, 0.28, 0.35)
    # soft diagonal furrows instead of hard horizontal lines
    for y in range(SIZE):
        for x in range(SIZE):
            if (x + y * 2) % 6 == 0:
                px(tiles['farm'], x, y, mix(C(78, 68, 40), tiles['farm'].getpixel((x, y))[:3], 0.35))

    tiles['water'] = fill_water(C(24, 56, 86), C(40, 90, 124), C(86, 140, 172), 14)
    tiles['deepwater'] = fill_water(C(12, 32, 54), C(22, 52, 78), C(40, 78, 110), 15)
    tiles['swamp'] = fill_organic(C(46, 64, 40), C(62, 82, 48), C(78, 100, 58), 16, 0.3, 0.45)
    tiles['lava'] = fill_water(C(110, 28, 12), C(190, 76, 22), C(245, 170, 50), 17)

    tiles['wall'] = fill_wall()
    tiles['cliff'] = fill_organic(C(96, 86, 68), C(118, 106, 84), C(140, 128, 100), 19, 0.4, 0.4)
    rim(tiles['cliff'], C(48, 42, 34), C(72, 64, 50))

    def on(ground_key, paint):
        im = tiles[ground_key].copy()
        paint(im)
        return im

    tiles['rock'] = on(
        'ground',
        lambda im: (
            circle(im, 8, 8, 5, C(120, 116, 110), C(60, 56, 52)),
            circle(im, 7, 7, 2, C(150, 146, 140)),
        ),
    )
    tiles['rubble'] = on(
        'cobble',
        lambda im: [
            rect(im, x, y, x + s, y + s, C(108, 104, 98), C(50, 48, 46))
            for x, y, s in [(3, 4, 2), (9, 3, 2), (12, 8, 1), (5, 11, 2), (10, 12, 1)]
        ],
    )
    tiles['fence'] = on(
        'grass',
        lambda im: (
            [px(im, x, 7, C(118, 86, 50)) or px(im, x, 8, C(90, 64, 38)) for x in range(2, 15)],
            [circle(im, x, 8, 1, C(130, 96, 58), C(70, 50, 30)) for x in (3, 8, 13)],
        ),
    )
    tiles['crystal'] = on(
        'stonefloor',
        lambda im: [
            px(
                im,
                x,
                y,
                C(40, 80, 120)
                if abs(x - 8) + abs(y - 8) == 5
                else C(120, 180, 220)
                if abs(x - 8) + abs(y - 8) < 3
                else C(70, 130, 180),
            )
            for y in range(16)
            for x in range(16)
            if abs(x - 8) + abs(y - 8) <= 5
        ],
    )

    # bridge: diagonal-ish deck over water (not a hard H band)
    tiles['bridge'] = tiles['water'].copy()
    for y in range(4, 12):
        for x in range(16):
            n = hash2(x, y, 22)
            c = mix(C(130, 96, 56), C(160, 124, 78), n)
            if (x + y) % 3 == 0:
                c = mix(c, C(55, 38, 22), 0.45)
            if y in (4, 11):
                c = mix(c, C(72, 50, 30), 0.7)
            px(tiles['bridge'], x, y, c)

    tiles['door'] = tiles['wood'].copy()
    rect(tiles['door'], 3, 1, 12, 14, C(40, 30, 20), C(24, 18, 12))
    rect(tiles['door'], 5, 3, 10, 12, C(118, 86, 52), C(70, 50, 30))
    px(tiles['door'], 9, 8, C(210, 185, 90))

    # stairs: concentric diamond steps (top-down), not H bars
    tiles['stairs'] = new()
    for y in range(SIZE):
        for x in range(SIZE):
            d = abs(x - 8) + abs(y - 8)
            step = d // 2
            c = mix(C(70, 74, 80), C(150, 154, 160), min(1, step / 5))
            if d % 2 == 0:
                c = mix(c, C(30, 32, 36), 0.45)
            if min(x, y, 15 - x, 15 - y) == 0:
                c = C(40, 42, 46)
            px(tiles['stairs'], x, y, c)

    tiles['roof'] = fill_diagonal_weave(C(130, 48, 48), C(156, 60, 58), 21, step=2)
    rim(tiles['roof'], C(70, 28, 28), C(100, 40, 40))

    tiles['house'] = fill_house_topdown()
    tiles['cave'] = fill_cave()
    tiles['castle'] = on(
        'stonefloor',
        lambda im: (
            rect(im, 1, 1, 14, 14, C(112, 116, 124), C(48, 50, 56)),
            rect(im, 5, 5, 10, 10, C(68, 72, 80), C(36, 38, 42)),
            [
                rect(im, x, y, x + 2, y + 2, C(128, 132, 140), C(50, 52, 56))
                for x, y in [(2, 2), (12, 2), (2, 12), (12, 12)]
            ],
        ),
    )
    tiles['well'] = on(
        'cobble',
        lambda im: (
            circle(im, 8, 8, 5, C(108, 112, 116), C(50, 52, 56)),
            circle(im, 8, 8, 3, C(22, 42, 62), C(12, 24, 36)),
        ),
    )

    tiles['bush'] = on(
        'grass',
        lambda im: (
            circle(im, 7, 8, 4, C(44, 98, 52), C(26, 64, 32)),
            circle(im, 10, 9, 3, C(58, 116, 64), C(28, 72, 36)),
        ),
    )
    tiles['tree'] = on(
        'grass',
        lambda im: (
            circle(im, 8, 8, 6, C(30, 86, 44), C(16, 52, 28)),
            circle(im, 8, 7, 3, C(52, 116, 60)),
            circle(im, 8, 9, 1, C(96, 68, 40)),
        ),
    )
    tiles['flower'] = on(
        'grass',
        lambda im: [
            circle(im, cx, cy, 1, col)
            for cx, cy, col in [
                (5, 6, C(220, 86, 108)),
                (11, 5, C(236, 214, 90)),
                (8, 11, C(196, 98, 196)),
                (12, 10, C(96, 156, 236)),
            ]
        ],
    )

    tiles['chest'] = on(
        'stonefloor',
        lambda im: (
            rect(im, 4, 5, 11, 11, C(132, 94, 50), C(68, 46, 24)),
            rect(im, 4, 5, 11, 8, C(164, 122, 64), C(68, 46, 24)),
            px(im, 8, 8, C(230, 198, 84)),
        ),
    )
    tiles['barrel'] = on(
        'wood',
        lambda im: (
            circle(im, 8, 8, 5, C(128, 90, 52), C(70, 48, 28)),
            [
                px(im, x, y, C(76, 52, 30))
                for y in (5, 11)
                for x in range(4, 13)
                if math.hypot(x - 8, y - 8) <= 5
            ],
        ),
    )
    tiles['crate'] = on(
        'wood',
        lambda im: (
            rect(im, 4, 4, 11, 11, C(146, 112, 68), C(82, 58, 34)),
            [px(im, i, i, C(90, 66, 38)) or px(im, i, 15 - i, C(90, 66, 38)) for i in range(4, 12)],
        ),
    )
    tiles['bookshelf'] = on(
        'wood',
        lambda im: (
            rect(im, 3, 3, 12, 12, C(88, 62, 38), C(48, 32, 20)),
            [
                px(
                    im,
                    x,
                    y,
                    C(55, 38, 24)
                    if y % 2 == 0
                    else [C(150, 60, 60), C(60, 90, 150), C(170, 150, 70), C(70, 120, 70), C(120, 80, 140)][
                        (x + y) % 5
                    ],
                )
                for y in range(4, 12)
                for x in range(4, 12)
            ],
        ),
    )
    tiles['torch'] = on(
        'stonefloor',
        lambda im: (
            circle(im, 8, 9, 2, C(96, 72, 42), C(50, 40, 24)),
            circle(im, 8, 7, 3, C(244, 172, 58), C(210, 88, 28)),
            circle(im, 8, 6, 1, C(255, 232, 150)),
        ),
    )
    tiles['sign'] = on(
        'grass',
        lambda im: (
            rect(im, 8, 8, 8, 12, C(104, 76, 44)),
            rect(im, 4, 4, 11, 8, C(156, 122, 74), C(92, 66, 40)),
        ),
    )
    tiles['anchor'] = on(
        'shipdeck',
        lambda im: (
            circle(im, 8, 5, 2, C(100, 106, 114), C(48, 52, 58)),
            rect(im, 7, 5, 8, 12, C(76, 82, 90)),
            rect(im, 4, 11, 11, 12, C(76, 82, 90)),
            rect(im, 4, 9, 5, 12, C(76, 82, 90)),
            rect(im, 10, 9, 11, 12, C(76, 82, 90)),
        ),
    )
    tiles['gravestone'] = on(
        'dirt',
        lambda im: (
            rect(im, 5, 5, 10, 12, C(128, 132, 136), C(70, 74, 78)),
            circle(im, 8, 5, 3, C(128, 132, 136), C(70, 74, 78)),
        ),
    )

    for name, im in tiles.items():
        im.save(OUT / f'{name}.png')
        print('wrote', name)

    # preview contact + wood L mock
    order = list(tiles.keys())
    cols = 8
    rows = (len(order) + 7) // 8
    prev = Image.new('RGBA', (cols * 18, rows * 18), (14, 16, 20, 255))
    for i, n in enumerate(order):
        prev.paste(tiles[n], ((i % cols) * 18 + 1, (i // cols) * 18 + 1))
    (ROOT / 'generated_images').mkdir(exist_ok=True)
    prev.resize((cols * 40, rows * 40), Image.NEAREST).save(
        ROOT / 'generated_images' / 'pas-snow-topdown-tiles.png'
    )

    # 4×4 wood join mock (should show L parquet continuously)
    mock = Image.new('RGBA', (4 * 16, 4 * 16))
    for y in range(4):
        for x in range(4):
            mock.paste(tiles['wood'], (x * 16, y * 16))
    mock.resize((4 * 48, 4 * 48), Image.NEAREST).save(
        ROOT / 'generated_images' / 'pas-snow-wood-join-mock.png'
    )
    print(f'{len(tiles)} tiles → {OUT}')


if __name__ == '__main__':
    main()
