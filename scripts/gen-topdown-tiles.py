#!/usr/bin/env python3
"""Generate crisp true top-down 16×16 tiles for Pas Snów (bird's eye only).

Run from repo root:
  python3 scripts/gen-topdown-tiles.py
"""
from __future__ import annotations

import math
import os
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


def hash2(x: int, y: int, s: int) -> float:
    n = math.sin((x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453)
    return n - math.floor(n)


def px(im: Image.Image, x: int, y: int, c: tuple[int, int, int], a: int = 255) -> None:
    if 0 <= x < SIZE and 0 <= y < SIZE:
        im.putpixel((x, y), (*c, a))


def new() -> Image.Image:
    return Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))


def fill_speckle(base, mid, hi, seed, density=0.35):
    im = new()
    for y in range(SIZE):
        for x in range(SIZE):
            h = hash2(x, y, seed)
            h2 = hash2(x + 5, y + 2, seed + 3)
            if h < density * 0.4:
                c = hi
            elif h > 1 - density * 0.35:
                c = mix(base, (0, 0, 0), 0.25)
            else:
                c = mix(base, mid, h2)
            if h2 > 0.92:
                c = hi
            px(im, x, y, c)
    return im


def fill_planks(board, groove, seed, axis='x'):
    im = new()
    for y in range(SIZE):
        for x in range(SIZE):
            along = x if axis == 'x' else y
            across = y if axis == 'x' else x
            bi = along // 4
            loc = along % 4
            h = hash2(across, bi, seed)
            c = mix(board, mix(board, (255, 255, 255), 0.12), h * 0.55)
            if loc == 0:
                c = groove
            elif loc == 3:
                c = mix(c, groove, 0.3)
            if loc == 2 and across in (1, 14) and bi % 2 == 0:
                c = mix(c, groove, 0.5)
            px(im, x, y, c)
    return im


def fill_flagstone(mortar, a, b, seed, cell=4):
    im = new()
    for y in range(SIZE):
        for x in range(SIZE):
            if x % cell == 0 or y % cell == 0:
                px(im, x, y, mortar)
                continue
            bx, by = x // cell, y // cell
            h = hash2(bx, by, seed)
            c = a if h > 0.5 else b
            c = mix(c, a, hash2(x, y, seed + 1) * 0.2)
            px(im, x, y, c)
    return im


def fill_cobble(base, stone, edge, seed):
    im = fill_speckle(base, mix(base, stone, 0.5), stone, seed, 0.25)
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


def fill_water(deep, mid, hi, seed):
    im = new()
    for y in range(SIZE):
        for x in range(SIZE):
            w = 0.5 + 0.5 * math.sin(x * 0.85 + y * 0.4 + seed * 0.2)
            h = hash2(x, y, seed)
            t = w * 0.65 + h * 0.35
            c = hi if t > 0.75 else mid if t > 0.4 else deep
            px(im, x, y, c)
    return im


def fill_wall():
    im = new()
    rim, body, lite = C(36, 38, 42), C(78, 82, 88), C(108, 112, 118)
    for y in range(SIZE):
        for x in range(SIZE):
            d = min(x, y, 15 - x, 15 - y)
            h = hash2(x, y, 41)
            if d == 0:
                c = rim
            elif d == 1:
                c = mix(rim, body, 0.55)
            else:
                c = mix(body, lite, 0.25 + h * 0.35)
                if (x == 7 or y == 7) and d > 2:
                    c = mix(c, rim, 0.35)
            px(im, x, y, c)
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
    tiles['grass'] = fill_speckle(C(52, 86, 46), C(70, 112, 58), C(98, 140, 78), 1, 0.45)
    tiles['ground'] = fill_speckle(C(86, 64, 42), C(112, 86, 56), C(140, 110, 72), 2, 0.4)
    tiles['dirt'] = fill_speckle(C(72, 54, 38), C(98, 74, 48), C(120, 92, 62), 3, 0.35)
    tiles['path'] = fill_cobble(C(118, 100, 70), C(168, 148, 108), C(84, 70, 48), 4)
    tiles['sand'] = fill_speckle(C(168, 148, 104), C(194, 172, 124), C(220, 200, 150), 5, 0.25)
    tiles['snow'] = fill_speckle(C(198, 208, 216), C(228, 234, 238), C(250, 252, 255), 6, 0.2)
    tiles['ice'] = fill_speckle(C(140, 180, 200), C(176, 208, 224), C(220, 238, 246), 7, 0.22)
    for i in range(16):
        px(tiles['ice'], i, (i * 3) % 16, mix(C(140, 180, 200), C(255, 255, 255), 0.4))
    tiles['wood'] = fill_planks(C(118, 82, 48), C(72, 48, 28), 8, 'x')
    tiles['shipdeck'] = fill_planks(C(98, 70, 42), C(60, 42, 26), 9, 'y')
    tiles['stonefloor'] = fill_flagstone(C(52, 54, 58), C(118, 122, 128), C(98, 102, 108), 10, 4)
    tiles['cobble'] = fill_cobble(C(72, 74, 78), C(128, 130, 134), C(48, 50, 54), 11)
    tiles['carpet'] = new()
    for y in range(16):
        for x in range(16):
            if min(x, y, 15 - x, 15 - y) == 0:
                c = C(70, 22, 26)
            elif min(x, y, 15 - x, 15 - y) == 1:
                c = C(140, 70, 48)
            else:
                c = C(150, 70, 48) if (x + y) % 3 == 0 else C(112, 36, 40)
            px(tiles['carpet'], x, y, c)
    tiles['farm'] = fill_speckle(C(110, 98, 52), C(132, 118, 64), C(154, 140, 80), 12, 0.2)
    for y in range(16):
        if y % 3 == 0:
            for x in range(16):
                px(tiles['farm'], x, y, C(78, 68, 40))

    tiles['water'] = fill_water(C(24, 56, 86), C(40, 90, 124), C(86, 140, 172), 13)
    tiles['deepwater'] = fill_water(C(12, 32, 54), C(22, 52, 78), C(40, 78, 110), 14)
    tiles['swamp'] = fill_speckle(C(46, 64, 40), C(62, 82, 48), C(78, 100, 58), 15, 0.4)
    tiles['lava'] = fill_water(C(110, 28, 12), C(190, 76, 22), C(245, 170, 50), 16)

    tiles['wall'] = fill_wall()
    tiles['cliff'] = new()
    for y in range(16):
        for x in range(16):
            d = min(x, y, 15 - x, 15 - y)
            h = hash2(x, y, 19)
            if d == 0:
                c = C(48, 42, 34)
            elif d == 1:
                c = C(78, 70, 56)
            else:
                c = mix(C(108, 96, 76), C(140, 128, 100), h)
            px(tiles['cliff'], x, y, c)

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

    tiles['bridge'] = tiles['water'].copy()
    for y in range(5, 11):
        for x in range(16):
            h = hash2(x, y, 22)
            c = mix(C(130, 96, 56), C(160, 124, 78), h)
            if y in (5, 10):
                c = C(72, 50, 30)
            if x % 3 == 0:
                c = mix(c, C(55, 38, 22), 0.6)
            px(tiles['bridge'], x, y, c)

    tiles['door'] = tiles['wood'].copy()
    rect(tiles['door'], 3, 1, 12, 14, C(40, 30, 20), C(24, 18, 12))
    rect(tiles['door'], 5, 3, 10, 12, C(118, 86, 52), C(70, 50, 30))
    px(tiles['door'], 9, 8, C(210, 185, 90))

    tiles['stairs'] = new()
    for y in range(16):
        step = y // 2
        c = mix(C(70, 74, 80), C(150, 154, 160), step / 8)
        for x in range(16):
            if x in (0, 15):
                px(tiles['stairs'], x, y, C(40, 42, 46))
            elif y % 2 == 0:
                px(tiles['stairs'], x, y, mix(c, C(20, 20, 24), 0.5))
            else:
                px(tiles['stairs'], x, y, c)

    tiles['roof'] = new()
    for y in range(16):
        for x in range(16):
            c = C(156, 60, 58) if ((x // 2) + y) % 2 == 0 else C(130, 48, 48)
            if y % 2 == 0:
                c = mix(c, C(40, 18, 18), 0.45)
            px(tiles['roof'], x, y, c)

    tiles['house'] = on(
        'grass',
        lambda im: (
            rect(im, 2, 3, 13, 12, C(148, 68, 58), C(84, 36, 32)),
            [px(im, x, 7, C(176, 96, 74)) or px(im, x, 8, C(100, 48, 40)) for x in range(2, 14)],
            rect(im, 11, 4, 13, 6, C(96, 96, 100), C(50, 50, 54)),
        ),
    )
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
    tiles['tent'] = on(
        'sand',
        lambda im: [
            px(
                im,
                x,
                y,
                C(90, 70, 40) if abs(x - 8) == max(1, (12 - y) // 2 + 2) or y == 3 else C(160, 130, 74),
            )
            for y in range(3, 13)
            for x in range(16)
            if abs(x - 8) <= max(1, (12 - y) // 2 + 2)
        ]
        + [px(im, 8, 7, C(70, 50, 30)), px(im, 8, 8, C(70, 50, 30))],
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

    print(f'{len(tiles)} tiles → {OUT}')


if __name__ == '__main__':
    main()
