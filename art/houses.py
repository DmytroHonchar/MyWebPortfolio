"""Models the eight buildings of the street and packs them for the website.

  blender -b --factory-startup --python art/houses.py --

To work on a few at a time, add [names] --part folder, then join them with --pack folder.

Each house is built from the blocks in build.py, then soft shade and lamplight are baked in.
"""
import gzip
import json
import os
import struct
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import *  # noqa: E402,F403
from build import GREENS as BOKEH  # noqa: E402

GLASS = 13
HALF = PI / 2
BACK = -2.07


# ---- shared details ---------------------------------------------------
def sides(h, fn):
    """Draw something on both side walls, as if each faced the viewer."""
    for s in (-1, 1):
        with h.at(0, s * HALF, 0, (s * 3.2, 0, -0.95)):
            fn(s)


def board(h, color, y=3.17, height=0.40, trim=None, half=3.24, z=0.24):
    """The long board the shop name is painted on, under a moulded hood."""
    trim = color if trim is None else trim
    h.box(color, 0, y, z / 2 - 0.02, half * 2, height, z, PAINT)
    top = y + height / 2
    h.cornice(trim, top, [(0.10, 0.0), (0.13, 0.03), (0.20, 0.05), (0.27, 0.10), (0.27, 0.14), (0.0, 0.19)], half - 0.02, z - 0.10)
    h.cornice(trim, y - height / 2, [(0.0, -0.07), (0.12, -0.05), (0.14, -0.02), (0.14, 0.02), (0.0, 0.03)], half - 0.02, z - 0.10)


def console(h, color, x, y, w=0.2, high=0.42, deep=0.30, z=0.1, kind=PAINT):
    """A scrolled bracket."""
    side = [(0, 0), (deep * 0.32, 0.02), (deep * 0.42, high * 0.2), (deep * 0.50, high * 0.45), (deep * 0.86, high * 0.66), (deep, high * 0.82), (deep, high), (0, high)]
    with h.at(0, -HALF, 0, (x + w / 2, y, z)):
        h.slab(color, [(a, b) for a, b in side], 0, w, kind)
    for dy, r in ((high * 0.80, 0.062), (high * 0.16, 0.040)):
        d = deep * (0.94 if dy > high / 2 else 0.36)
        h.tube(color, [(x - w / 2 - 0.012, y + dy, z + d), (x + w / 2 + 0.012, y + dy, z + d)], r, 10, kind)


def chimney(h, color, x, z, y0, y1, w=0.62, d=0.46, pots=2, cap=0xC9B99A, kind=BRICK, pot=0xB0603E):
    h.box(color, x, (y0 + y1) / 2, z, w, y1 - y0, d, kind, step=0.3)
    for dy, grow in ((-0.34, 0.05), (-0.10, 0.10), (0.0, 0.16)):
        h.box(cap if dy == 0 else color, x, y1 + dy, z, w + grow, 0.075, d + grow, STONE if dy == 0 else kind)
    for i in range(pots):
        px = x + (i - (pots - 1) / 2) * w / pots
        h.turned(pot, [(0.085, 0), (0.075, 0.06), (0.070, 0.24), (0.088, 0.27), (0.088, 0.31), (0.05, 0.31)], (px, y1 + 0.03, z), 10, PAINT)


def leaf(h, base, way, length, width, droop, color, rows=6):
    """One folded leaf blade."""
    base, way = np.array(base, float), unit(np.array(way, float))
    side = np.cross(way, (0, 1, 0))
    side = unit(side) if np.linalg.norm(side) > 1e-3 else np.array([1.0, 0, 0])
    p = []
    for i in range(rows):
        t = i / (rows - 1)
        c = base + way * length * t + np.array([0, -droop * t * t, 0])
        w = width * np.sin(PI * min(0.98, 0.10 + 0.88 * t)) ** 0.8 / 2
        p.append([c - side * w + (0, 0.25 * w, 0), c, c + side * w + (0, 0.25 * w, 0)])
    tone = rgb(color) * (0.75 + 0.45 * h.rng.random())
    h.grid(np.array(p), 0, LEAF, tone=np.tile(tone, (rows, 3, 1)))


def fern(h, x, y, z, size, color, n=9, spread=1.0, up=0.9):
    for i in range(n):
        a = i * 2.4 + h.rng.random()
        lift = up * (0.6 + 0.6 * h.rng.random())
        leaf(h, (x, y, z), (np.cos(a) * spread, lift, np.sin(a) * spread * 0.7 + 0.15), size * (0.75 + 0.5 * h.rng.random()), size * 0.26, size * 0.55, color)


def bush(h, x, y, z, w, high, d, color, n=60, size=0.085):
    """A clump of small leaves."""
    for i in range(n):
        k = 1 - 2 * (i + 0.5) / n
        r = np.sqrt(1 - k * k)
        a = i * 2.39996
        o = np.array([np.cos(a) * r, k, np.sin(a) * r])
        c = np.array([x, y, z]) + o * (w, high, d) * (0.75 + 0.35 * h.rng.random())
        leaf(h, c, o + (0, 0.35, 0.25) + h.rng.normal(0, 0.35, 3), size * (0.8 + 0.7 * h.rng.random()), size * 0.75, size * 0.2, color, 3)


def flowers(h, x, y, z, w, d, color, n=16, r=0.032):
    for _ in range(n):
        px, pz = x + h.rng.uniform(-w, w) / 2, z + h.rng.uniform(-d, d) / 2
        tone = rgb(color) * (0.85 + 0.3 * h.rng.random())
        h.turned(0, [(0.001, r * 0.9), (r, r * 0.5), (r * 0.75, 0), (0.001, -r * 0.2)][::-1], (px, y + h.rng.uniform(-0.02, 0.06), pz), 6, LEAF, tone=np.tile(tone, (4, 7, 1)))


def kawara(h, surface, columns, color, rise=0.045, laps=9, caps=True, edge=0x2A3444):
    """Japanese clay tiles: pans between round ribs, each rib a chain of lapped barrels."""
    us, vs = np.linspace(0, 1, columns * 2 + 1), np.linspace(0, 1, laps * 2 + 1)
    p = np.array([surface(us, np.full(len(us), v)) for v in vs])
    h.grid(p, edge, TILE)
    e = 1e-3
    for i in range(columns + 1):
        u = np.array([i / columns])
        pts, r = [], []
        for j in range(laps):
            for t in (0.02, 0.98):
                v = np.array([(j + t) / laps])
                at = surface(u, v)[0]
                k = np.clip(u, e, 1 - e)
                n = unit(np.cross(surface(k + e, v)[0] - surface(k - e, v)[0], surface(u, np.minimum(v + e, 1))[0] - surface(u, np.maximum(v - e, 0))[0]))
                pts.append(at + n * 0.012)
                r.append(rise * (1.12 if t < 0.5 else 0.94))
        shade = rgb(color) * (0.86 + 0.28 * h.rng.random())
        h.tube(shade, pts, r, 8, TILE)
        if caps:
            a, b = pts[0], pts[1]
            t = unit(a - b)
            h.tube(edge, [a + t * 0.004, a + t * 0.034], rise * 1.32, 10, TILE)
            h.tube(shade, [a + t * 0.034, a + t * 0.046], [rise * 1.0, rise * 0.55], 10, TILE)


def sangawara(h, surface, columns, laps, colors, wave=0.022, thick=0.026, under=0x56694F, end=1.0):
    """Glazed tiles with a soft S-shaped roll, each one lapping the course below."""
    colors = [rgb(c) for c in colors]
    side = np.linspace(-0.5, 0.5, 7)
    roll = wave * (np.cos((side + 0.12) * 2 * PI) * 0.75 + 0.25 * np.cos((side + 0.12) * 4 * PI))
    e = 1e-3
    for j in range(laps):
        for i in range(columns):
            v0, v1 = j / laps, min(end, (j + 1.18) / laps)
            u = (i + 0.5 + side * 1.06) / columns
            low, high = surface(np.clip(u, 0, 1), np.full(7, v0)), surface(np.clip(u, 0, 1), np.full(7, v1))
            c, m = np.array([(i + 0.5) / columns]), np.array([(v0 + v1) / 2])
            n = unit(np.cross(surface(c + e, m)[0] - surface(c - e, m)[0], surface(c, m + e)[0] - surface(c, m - e)[0]))
            shade = colors[int(h.rng.random() * len(colors))] * (0.90 + 0.20 * h.rng.random())
            top = low + n * (roll + thick)[:, None]
            seed = h.rng.random()
            uv = [[(q * 0.2, t) for q in side] for t in (0.0, 0.2)]
            h.grid([top, high + n * (roll + 0.004)[:, None]], 0, TILE, uv, seed=seed, tone=np.tile(shade, (2, 7, 1)))
            h.grid([low + n * (roll - 0.004)[:, None], top], 0, TILE, uv, seed=seed, tone=np.tile(shade * 0.74, (2, 7, 1)))
    us, vs = np.linspace(0, 1, 13), np.linspace(0, 1, 5)
    h.grid([surface(us, np.full(13, v)) - (0, 0.045, 0) for v in vs], under, TIMBER)


def ivy(h, path, spread, n, color=0x5E8A45, size=0.085, turn_y=0.0):
    """Leaves climbing a flat wall along a path of (x, y, z) points."""
    path = np.array(path, float)
    side, out = np.array([np.cos(turn_y), 0, -np.sin(turn_y)]), np.array([np.sin(turn_y), 0, np.cos(turn_y)])
    greens = [rgb(color), rgb(color) * (1.25, 1.18, 0.95), rgb(color) * (0.72, 0.85, 0.85)]
    for p in range(len(path) - 1):
        h.tube(0x5C4A34, [path[p], (path[p] + path[p + 1]) / 2 + side * 0.03, path[p + 1]], 0.011, 5, TIMBER)
    for _ in range(n):
        k = h.rng.random() * (len(path) - 1.001)
        i = int(k)
        at = path[i] + (path[i + 1] - path[i]) * (k - i)
        at = at + side * h.rng.normal(0, spread * (1 - 0.55 * k / len(path))) + (0, h.rng.normal(0, 0.05), 0) + out * h.rng.uniform(0.01, 0.07)
        way = side * h.rng.normal(0, 0.8) + (0, -0.5 - 0.5 * h.rng.random(), 0) + out * 0.35
        tone = greens[int(h.rng.random() * 3)]
        leaf(h, at, way, size * h.rng.uniform(0.75, 1.4), size * 0.85, -0.012, sum(int(round(np.clip(c, 0, 1) * 255)) << s for c, s in zip(tone, (16, 8, 0))), 4)


# ---- 1. Mori Coffee: green tiles, a moon window and a roof garden --------
def mori(h):
    honey, dark, cream = 0xB98352, 0x6E4A32, 0xF6E8CC
    glaze, ridge = (0x8CA383, 0x99AF8E, 0x7F987A, 0xA6B897), 0x627B66
    # A long low roof over the counter, dipping gently and lifting at its ends.
    def lower(u, v):
        s = 2 * np.asarray(u) - 1
        v = np.asarray(v)
        return np.stack([s * (3.56 - 0.16 * v), 3.24 + 0.44 * v ** 1.2 + 0.12 * np.abs(s) ** 5 * (1 - v), 1.00 - 1.06 * v], 1)
    sangawara(h, lower, 30, 5, glaze)
    edge = [lower([u], [0.0])[0] + (0, -0.045, -0.02) for u in np.linspace(0, 1, 21)]
    h.sweep(honey, [(0.03, -0.05), (0.03, 0.05), (-0.05, 0.05), (-0.05, -0.05)], edge, [(0, 0, 1)] * 21, kind=TIMBER)
    for s in (0, 1):
        h.tube(ridge, [lower([float(s)], [v])[0] + (0, 0.045, 0) for v in np.linspace(0, 1, 7)], 0.062, 9, TILE)
    h.tube(ridge, [lower([u], [1.0])[0] + (0, 0.05, 0.02) for u in np.linspace(0, 1, 15)], 0.055, 9, TILE)
    # Warm timber below it.
    wob = lambda t, y: 0.02 * np.sin(3 * t + y * 2)
    for s in (-1, 1):
        h.turned(honey, [(0.105, y) for y in np.linspace(0.36, 3.12, 10)], (s * 3.12, 0, 0.14), 14, TIMBER, wave=wob)
        h.turned(0x9A9890, [(0.20, 0.2), (0.21, 0.28), (0.17, 0.38), (0.05, 0.40)], (s * 3.12, 0, 0.14), 14, STONE, wave=wob)
        h.tube(honey, [(s * 3.10, 2.35, 0.20), (s * 2.98, 2.72, 0.44), (s * 2.88, 3.04, 0.70)], [0.045, 0.05, 0.045], 8, TIMBER)
    h.box(honey, 0, 3.06, 0.68, 6.86, 0.12, 0.11, TIMBER)
    for i in range(17):
        x = -3.28 + i * 0.41
        h.beam(honey, (x, 3.16, 0.94), (x, 3.56, -0.02), 0.055, 0.075)
    h.wall(honey, -3.2, 3.2, 3.0, 3.62, 0.03, BOARDS)
    h.flank(0x9C6E48, 0.2, 3.62, BOARDS)
    # Upstairs: one cream room on the left, open terrace on the right.
    cx, half, back, zf, top = -1.10, 1.98, -1.95, -0.20, 4.98
    h.box(honey, 0, 3.60, -1.06, 6.42, 0.12, 2.02, BOARDS)
    h.wall(cream, cx - half, cx + half, 3.62, top, zf, STUCCO, 0.18)
    with h.at(0, 0, 0, (cx, 0, 0)):
        h.flank(cream, 3.62, top, STUCCO, half, back, zf)
    for x in (-half, -0.32, half):
        h.box(honey, cx + x, 4.30, zf + 0.02, 0.13, 1.40, 0.12, TIMBER)
    for y in (3.72, top - 0.06):
        h.box(honey, cx, y, zf + 0.03, half * 2 + 0.14, 0.12, 0.13, TIMBER)
    for s in (-1, 1):
        for z in (back + 0.1, -1.05):
            h.box(honey, cx + s * half, 4.30, z, 0.10, 1.40, 0.12, TIMBER)
        for y in (3.72, top - 0.06):
            h.box(honey, cx + s * half, y, (back + zf) / 2, 0.10, 0.12, zf - back, TIMBER)
    # The moon window.
    mx, my, r = cx - 1.16, 4.32, 0.47
    ring = arc(mx, my, r, 0, 2 * PI, 36)[:-1]
    h.pane(ring, zf + 0.012)
    around = np.linspace(0, 2 * PI, 37)[:-1]
    h.sweep(dark, [(-0.02, 0), (-0.02, 0.09), (0.035, 0.11), (0.085, 0.09), (0.085, 0)], [(x, y, zf) for x, y in ring], [(np.cos(a), np.sin(a), 0) for a in around], [(0, 0, 1)] * 36, TIMBER, closed=True)
    for i in (-1, 0, 1):
        o = i * 0.235
        c = np.sqrt(r * r - o * o)
        h.box(dark, mx + o, my, zf + 0.04, 0.022, 2 * c, 0.03, TIMBER, bevel=0.004, step=1)
    for o in (-0.12, 0.12):
        h.box(dark, mx, my + o, zf + 0.04, 2 * np.sqrt(r * r - o * o), 0.022, 0.03, TIMBER, bevel=0.004, step=1)
    h.lamp(mx, my, zf + 0.35, 0.6)
    # A row of tall lattice windows with a planted sill.
    wx, ww = cx + 0.84, 1.86
    for i in range(3):
        x = wx + (i - 1) * ww / 3
        w = ww / 3 - 0.05
        h.pane([(x - w / 2, 3.98), (x + w / 2, 3.98), (x + w / 2, 4.76), (x - w / 2, 4.76)], zf + 0.012)
        for s in (-1, 1):
            h.box(dark, x + s * w / 2, 4.37, zf + 0.05, 0.05, 0.86, 0.07, TIMBER, step=1)
        for k in (-1, 1):
            h.box(dark, x + k * w / 6, 4.37, zf + 0.04, 0.020, 0.78, 0.03, TIMBER, bevel=0.004, step=1)
        for y in (4.17, 4.37, 4.57):
            h.box(dark, x, y, zf + 0.04, w, 0.020, 0.03, TIMBER, bevel=0.004, step=1)
        for y in (3.97, 4.77):
            h.box(dark, x, y, zf + 0.05, w + 0.06, 0.05, 0.08, TIMBER, step=1)
        h.lamp(x, 4.4, zf + 0.3, 0.4)
    h.box(honey, wx, 3.86, zf + 0.20, ww + 0.14, 0.06, 0.30, TIMBER)
    for i, c in enumerate((0xC9744A, 0xE8DCC0, 0x6F8FA0, 0xC9744A, 0xE8DCC0)):
        x = wx - 0.74 + i * 0.37
        h.turned(c, [(0.055, 0), (0.075, 0.12), (0.082, 0.12), (0.082, 0.145), (0.05, 0.145)], (x, 3.89, zf + 0.22), 12, PAINT)
        bush(h, x, 4.09, zf + 0.22, 0.11, 0.08, 0.09, (0x6B9A4C, 0x86AC56, 0x4F8450)[i % 3], 24, 0.075)
        if i % 2 == 0:
            flowers(h, x, 4.14, zf + 0.26, 0.18, 0.12, (0xF3C65A, 0xF6EFE0, 0xE98A4E)[i % 3], 6, 0.028)
    # The main roof: four sweeping slopes under a short ridge.
    y0, y1, rz = 4.92, 5.98, -1.06
    ex, ez, ridge_half = half + 0.46, 1.42, 0.98
    climb = lambda v: y0 + (y1 - y0) * (0.62 * v + 0.38 * v ** 2.4)
    corner = lambda s, v: 0.17 * np.abs(s) ** 4 * (1 - v) ** 1.6
    def front(u, v):
        s, v = 2 * np.asarray(u) - 1, np.asarray(v)
        return np.stack([cx + s * (ex + (ridge_half - ex) * v), climb(v) + corner(s, v), rz + ez * (1 - v)], 1)
    def end(k):
        def f(u, v):
            s, v = 2 * np.asarray(u) - 1, np.asarray(v)
            return np.stack([cx + k * (ex + (ridge_half - ex) * v), climb(v) + corner(s, v), rz - k * s * ez * (1 - v)], 1)
        return f
    def rear(u, v):
        return front(1 - np.asarray(u), v) * (1, 1, -1) + (0, 0, 2 * rz)
    # Tiles keep their width, so each course is cut to the length of its slope.
    def hipped(face, wide, narrow, laps):
        for j in range(laps):
            v = j / laps
            n = max(2, int(round((wide + (narrow - wide) * v) / 0.235)))
            sangawara(h, lambda u, t, a=v: face(u, np.minimum(1, a + np.asarray(t) / laps)), n, 1, glaze, end=1.3)
    hipped(front, 2 * ex, 2 * ridge_half, 7)
    for k in (-1, 1):
        hipped(end(k), 2 * ez, 0.12, 7)
        h.tube(ridge, [front([0.5 + k * 0.5], [v])[0] + (0, 0.055, 0) for v in np.linspace(0, 1, 13)], [0.085] + [0.066] * 12, 10, TILE)
        tip = front([0.5 + k * 0.5], [0.0])[0]
        h.turned(ridge, [(0.001, -0.02), (0.085, 0.0), (0.09, 0.05), (0.05, 0.11), (0.001, 0.13)], tip + (0, 0.05, 0), 12, TILE)
    h.grid([rear(np.linspace(0, 1, 13), np.full(13, v)) for v in np.linspace(0, 1, 7)], glaze[2], TILE)
    for i, (rad, y) in enumerate(((0.12, 0.05), (0.095, 0.14))):
        h.tube(ridge if i else 0x748D75, [(cx + x, y1 + y + 0.05 * (x / ridge_half) ** 2, rz) for x in np.linspace(-ridge_half - 0.10, ridge_half + 0.10, 11)], rad, 12, TILE)
    for k in (-1, 1):
        h.turned(ridge, [(0.13, -0.05), (0.15, 0.04), (0.11, 0.16), (0.05, 0.25), (0.001, 0.29)], (cx + k * (ridge_half + 0.09), y1 + 0.06, rz), 14, TILE)
    under = [front([u], [0.0])[0] + (0, -0.05, -0.03) for u in np.linspace(0, 1, 21)]
    h.sweep(honey, [(0.03, -0.05), (0.03, 0.05), (-0.05, 0.06), (-0.05, -0.05)], under, [(0, 0, 1)] * 21, kind=TIMBER)
    for u in np.linspace(0.05, 0.95, 15):
        p = front([u], [0.02])[0]
        h.beam(honey, (p[0], p[1] - 0.09, p[2] - 0.03), (p[0], y0 + 0.14, zf - 0.02), 0.05, 0.07)
    for k in (-1, 1):
        for q in np.linspace(0.12, 0.88, 7):
            p = end(k)([q], [0.02])[0]
            h.beam(honey, (p[0] - k * 0.03, p[1] - 0.09, p[2]), (cx + k * half, y0 + 0.14, p[2]), 0.05, 0.07)
    # A slim brick stove chimney with its own little tiled hat.
    h.box(0xB8694A, cx - 0.62, 6.02, rz - 0.42, 0.34, 0.95, 0.34, BRICK, step=0.25)
    h.box(cream, cx - 0.62, 6.50, rz - 0.42, 0.44, 0.07, 0.44, STONE)
    h.turned(ridge, [(0.30, 6.62), (0.17, 6.72), (0.001, 6.80)], (cx - 0.62, 0, rz - 0.42), 4, TILE, a0=PI / 4, a1=PI / 4 + 2 * PI)
    for a in (-1, 1):
        for b in (-1, 1):
            h.box(dark, cx - 0.62 + a * 0.13, 6.58, rz - 0.42 + b * 0.13, 0.04, 0.10, 0.04, TIMBER, step=1)
    # The roof garden.
    x0, x1 = cx + half + 0.10, 3.12
    for x in (x0 + 0.02, (x0 + x1) / 2, x1):
        h.box(honey, x, 3.98, -0.08, 0.085, 0.72, 0.085, TIMBER)
        h.turned(honey, [(0.055, 0), (0.06, 0.03), (0.001, 0.07)], (x, 4.33, -0.08), 10, TIMBER)
    for y, w in ((4.27, 0.07), (3.78, 0.05)):
        h.box(honey, (x0 + x1) / 2, y, -0.08, x1 - x0, w, 0.055, TIMBER)
        h.box(honey, x1, y, -1.02, 0.055, w, 1.88, TIMBER)
    for i in range(15):
        h.box(honey, x0 + 0.07 + i * (x1 - x0 - 0.12) / 14, 4.02, -0.08, 0.030, 0.46, 0.028, TIMBER, bevel=0.005, step=1)
    for i in range(12):
        h.box(honey, x1, 4.02, -0.24 - i * 0.15, 0.028, 0.46, 0.030, TIMBER, bevel=0.005, step=1)
    # A small maple in a glazed tub.
    tx, tz = 2.22, -0.95
    h.turned(0x5E86A0, [(0.20, 3.66), (0.27, 3.72), (0.31, 3.98), (0.34, 4.00), (0.34, 4.06), (0.28, 4.06), (0.27, 3.99), (0.001, 3.99)], (tx, 0, tz), 18, TILE)
    h.tube(0x7A5A42, [(tx, 3.98, tz), (tx + 0.05, 4.35, tz), (tx - 0.05, 4.72, tz), (tx + 0.02, 5.05, tz)], [0.065, 0.05, 0.042, 0.025], 8, TIMBER)
    for bx, by, bz in ((-0.42, 4.98, 0.08), (0.44, 4.92, 0.05), (0.08, 5.32, -0.05)):
        h.tube(0x7A5A42, [(tx - 0.02, 4.62, tz), (tx + bx * 0.5, 4.80, tz + bz), (tx + bx, by, tz + bz)], [0.034, 0.024, 0.012], 6, TIMBER)
    for bx, by, bz, w, high, c, n in ((-0.42, 5.00, 0.10, 0.36, 0.23, 0x7FA84C, 210), (0.44, 4.96, 0.08, 0.36, 0.22, 0x6B9A48, 210), (0.04, 5.34, 0.0, 0.42, 0.27, 0x9ABB58, 250), (0.02, 5.06, 0.22, 0.34, 0.20, 0x5C8C46, 150), (0.30, 5.24, 0.16, 0.24, 0.16, 0xD9A24A, 22)):
        bush(h, tx + bx, by, tz + bz, w, high, 0.30, c, n, 0.12)
    for i, (x, z, c, k) in enumerate(((1.24, -0.32, 0xC9744A, 1.0), (1.60, -0.36, 0xE8DCC0, 0.8), (2.82, -0.34, 0xC9744A, 1.1), (2.50, -0.30, 0x6F8FA0, 0.8))):
        h.turned(c, [(0.08 * k, 3.66), (0.12 * k, 3.88), (0.13 * k, 3.88), (0.13 * k, 3.93), (0.08 * k, 3.93)], (x, 0, z), 14, PAINT)
        fern(h, x, 3.93, z, 0.42 * k, (0x6B9A4C, 0x86AC56, 0x4F8450)[i % 3], 12, 0.7, 1.5)
        flowers(h, x, 4.24, z + 0.05, 0.26, 0.2, (0xF3C65A, 0xF6EFE0, 0xE98A4E, 0xF6EFE0)[i], 9, 0.032)
    # Vines spilling over the railing and the low roof.
    for x, length in ((1.30, 0.55), (2.05, 0.38), (2.95, 0.62)):
        ivy(h, [(x, 4.26, -0.02), (x + 0.05, 4.26 - length * 0.5, 0.0), (x - 0.02, 4.26 - length, 0.04)], 0.09, int(70 * length / 0.5), 0x6B9A4C, 0.08)
    # Paper lamps strung from the eave to the end post.
    h.box(honey, x1, 4.62, -0.08, 0.06, 0.62, 0.06, TIMBER)
    line = [(cx + ex - 0.1 + (x1 - cx - ex + 0.1) * t, 5.00 - 0.10 * t - 0.20 * np.sin(PI * t), -0.06) for t in np.linspace(0, 1, 12)]
    h.tube(0x3A3033, line, 0.007, 4)
    for q in (2, 5, 8):
        x, y, z = line[q]
        h.turned(0xFFE9BE, [(0.03, -0.18), (0.08, -0.14), (0.095, -0.085), (0.08, -0.03), (0.03, 0.0)], (x, y - 0.01, z), 12, PAINT)
        for dx in (-0.2, 0.2):
            h.lamp(x + dx, y - 0.12, z + 0.22, 0.6)
    # The house cat, asleep on the warm tiles.
    from sculpt import smin, surface
    kx, kz = -0.15, 0.42
    ky = float(lower([(kx / 3.5 + 1) / 2], [(1.0 - kz) / 1.06])[0][1]) + 0.05
    ball = lambda p, c, r: np.sqrt((((p - np.array(c)) / np.array(r)) ** 2).sum(1)) - 1
    def cat(p):
        d = ball(p, (0, 0.085, 0), (0.20, 0.115, 0.125)) * 0.11
        d = smin(d, ball(p, (-0.17, 0.10, 0.06), (0.088, 0.078, 0.080)) * 0.078, 0.03)
        for s in (-0.045, 0.045):
            d = smin(d, ball(p, (-0.18 + s, 0.175, 0.055), (0.022, 0.040, 0.018)) * 0.020, 0.010)
        for t in np.linspace(0, 1, 9):
            a = -0.3 + 2.5 * t
            d = smin(d, ball(p, (0.20 * np.cos(a), 0.035, 0.05 + 0.13 * np.sin(a)), (0.034, 0.032, 0.034)) * 0.032, 0.012)
        return d
    pos, nor, tri = surface(cat, (-0.32, -0.04, -0.2), (0.30, 0.26, 0.26), 0.012, 1500)
    stripe = np.clip(np.sin(pos[:, 0] * 62 + pos[:, 1] * 9) * 2.4 - 0.9, 0, 1)[:, None] * (pos[:, 1:2] > 0.09)
    white = np.clip((0.075 - pos[:, 1:2]) * 40, 0, 1) * (pos[:, 0:1] < -0.1)
    tone = rgb(0xE79A4C) * (1 - stripe) + rgb(0xB9652E) * stripe
    tone = tone * (1 - white) + rgb(0xFFF1DC) * white
    h.add(pos + (kx, ky, kz), nor, tri, tone, PAINT)
    def window(s):
        ring = arc(0, 1.86, 0.52, 0, 2 * PI, 28)[:-1]
        h.pane(ring, 0.015)
        h.sweep(dark, [(-0.02, 0), (-0.02, 0.09), (0.09, 0.09), (0.09, 0)], [(x, y, 0) for x, y in ring], [(np.cos(a), np.sin(a), 0) for a in np.linspace(0, 2 * PI, 28, endpoint=False)], [(0, 0, 1)] * 28, TIMBER, closed=True)
        for i in (-2, -1, 0, 1, 2):
            c = np.sqrt(0.52 ** 2 - (i * 0.17) ** 2)
            h.box(dark, i * 0.17, 1.86, 0.035, 0.024, 2 * c, 0.03, TIMBER, bevel=0.004, step=1)
        h.box(dark, 0, 1.98, 0.035, 1.0, 0.024, 0.03, TIMBER, bevel=0.004, step=1)
        h.lamp(0, 1.9, 0.3, 0.6)
        # Firewood, stacked for the winter.
        for r in range(4):
            for c in range(9 - (r % 2)):
                x = -0.62 + c * 0.155 + (r % 2) * 0.078
                if h.rng.random() < 0.94:
                    q = 0.068 + 0.012 * h.rng.random()
                    h.tube(rgb(0x9A7650) * (0.8 + 0.4 * h.rng.random()), [(x, 0.33 + r * 0.135, 0.02), (x, 0.33 + r * 0.135, 0.36)], q, 7, TIMBER)
        h.box(dark, 0, 0.26, 0.2, 1.5, 0.05, 0.36, TIMBER)
    sides(h, window)
    for x in (-2.94, 2.94):
        h.lamp(x, 2.35, 0.80, 1.5)
    for x in (-2.2, -0.8, 0.6):
        h.lamp(x, 2.0, 0.45, 0.8)


# ---- 2. Dockside Barbers: red brick, stone and copper bays ---------------
def barber(h):
    brick, stone, teal, copper = 0xB4553D, 0xE2D3B4, 0x3F7468, 0x6FA893
    eave = 5.18
    def gable(x):
        a = abs(x)
        if a > 1.42:
            return eave + 0.12
        if a > 0.92:
            return eave + 0.14 + 0.44 * (1 - np.sqrt(max(0, 1 - ((1.42 - a) / 0.5) ** 2)))
        return eave + 0.66 + 0.36 * np.sqrt(max(0, 1 - (a / 0.92) ** 2))
    h.wall(brick, -3.2, 3.2, 3.36, lambda x: gable(x) - 0.02, 0.06, BRICK, 0.13)
    line = [(x, gable(x)) for x in [3.2, 1.45, *np.linspace(1.42, 0.93, 9), 0.92, *np.linspace(0.915, -0.915, 25), -0.92, *np.linspace(-0.93, -1.42, 9), -1.45, -3.2]]
    pts = [np.array(p) for p in line]
    outs = []
    for i in range(len(pts)):
        t = unit(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
        outs.append((t[1], -t[0], 0))
    h.sweep(stone, [(0.0, 0.10), (0.02, 0.10), (0.09, 0.08), (0.09, -0.26), (0.0, -0.28)][::-1], [(*p, 0.06) for p in line], outs, [(0, 0, 1)] * len(line))
    h.slab(brick, [*line, (-3.2, eave - 0.3), (3.2, eave - 0.3)], -0.20, 0.055, BRICK)
    h.flank(brick, 0.2, eave + 0.1, BRICK)
    h.cornice(stone, eave - 0.10, [(0, -0.10), (0.05, -0.08), (0.06, 0.0), (0.12, 0.03), (0.20, 0.06), (0.20, 0.11), (0, 0.14)])
    for i in range(27):
        h.box(stone, -3.12 + i * 0.24, eave - 0.15, 0.12, 0.10, 0.085, 0.12, STONE, bevel=0.01, step=1)
    for y in (3.62, 4.42):
        h.box(stone, 0, y, 0.075, 6.42, 0.085, 0.05, STONE)
    # Corner stones.
    for s in (-1, 1):
        for i in range(8):
            w = 0.34 if i % 2 else 0.22
            h.box(rgb(stone) * (0.94 + 0.1 * h.rng.random()), s * (3.215 - w / 2), 3.50 + i * 0.205, 0.045, w, 0.185, 0.10, STONE, bevel=0.02)
            h.box(stone, s * 3.19, 3.50 + i * 0.205, -0.12 + (0.05 if i % 2 else 0), 0.08, 0.185, 0.28 if i % 2 else 0.42, STONE, bevel=0.02)
    # Two bays, corbelled out of the wall, with copper caps.
    plan = [np.array(q) for q in ((-0.86, 0.05), (-0.54, 0.47), (0.54, 0.47), (0.86, 0.05))]
    mitre = [(-1.0, 0, 0.35), (-0.62, 0, 1.0), (0.62, 0, 1.0), (1.0, 0, 0.35)]
    for cx in (-1.93, 1.93):
        ring = lambda y: [(cx + q[0], y, q[1]) for q in plan]
        h.sweep(teal, [(-0.36, -0.34), (-0.30, -0.30), (-0.20, -0.17), (-0.04, -0.06), (0.05, -0.04), (0.05, 0.04), (0, 0.05)], ring(3.80), mitre, kind=PAINT, step=0.3)
        h.sweep(teal, [(0, 0), (0.0, 0.30), (0.06, 0.31), (0.06, 0.37), (0, 0.38)], ring(3.82), mitre, kind=PAINT, step=0.3)
        h.sweep(teal, [(0.0, 0.0), (0.03, 0.0), (0.03, 0.12), (0.10, 0.16), (0.14, 0.22), (0.14, 0.27), (0, 0.30)], ring(5.00), mitre, kind=PAINT, step=0.3)
        for i in range(3):
            a, b = plan[i], plan[i + 1]
            mid, wide = (a + b) / 2, np.linalg.norm(b - a)
            ry = -np.arctan2(b[1] - a[1], b[0] - a[0])
            with h.at(0, ry, 0, (cx + mid[0], 0, mid[1])):
                h.sash(0, 4.60, wide - 0.17, 0.74, 0.0, 0xF0E7D3, columns=2 if i == 1 else 1, rows=2, deep=0.05, lit=cx < 0 or i == 1, glow=0.35)
                for k in range(2 if i == 1 else 1):
                    w = (wide - 0.2) / (2 if i == 1 else 1)
                    h.box(0x4B8778, (k - (0.5 if i == 1 else 0)) * w, 3.98, 0.012, w - 0.1, 0.17, 0.03, PAINT, bevel=0.01)
        for q in plan:
            h.tube(teal, [(cx + q[0], 3.85, q[1]), (cx + q[0], 5.02, q[1])], 0.035, 8, PAINT)
        rows = []
        for t in np.linspace(0, 1, 9):
            k = (1 - t) ** 1.75
            rows.append([(cx + q[0] * 1.12 * k, 5.28 + 0.74 * t, 0.02 + (q[1] + 0.06) * k) for q in [plan[0], (plan[0] + plan[1]) / 2, plan[1], (plan[1] + plan[2]) / 2, plan[2], (plan[2] + plan[3]) / 2, plan[3]]])
        h.grid(rows, copper, METAL)
        for j in (0, 2, 3, 4, 6):
            h.tube(0x86BBA4, [r[j] for r in rows], 0.018, 6, METAL)
        h.turned(copper, [(0.05, 0), (0.07, 0.04), (0.03, 0.08), (0.055, 0.13), (0.02, 0.18), (0.012, 0.32), (0.001, 0.33)], (cx, 5.98, 0.03), 10, METAL)
    # Arched stair window between the bays.
    arch = [(0.33, 3.86), (0.33, 4.60), *arc(0, 4.60, 0.33, 0, PI, 12)[1:-1], (-0.33, 4.60), (-0.33, 3.86)]
    h.pane(arch, 0.075, True)
    big = [(0.50, 3.80), (0.50, 4.60), *arc(0, 4.60, 0.50, 0, PI, 14)[1:-1], (-0.50, 4.60), (-0.50, 3.80)]
    h.slab(stone, big, 0.06, 0.15, STONE, [arch])
    for a in np.linspace(0, PI, 8):
        h.box(rgb(brick) * 0.85, 0.60 * np.cos(a), 4.60 + 0.60 * np.sin(a), 0.085, 0.12, 0.17, 0.06, STONE, rz=a, bevel=0.012)
    h.box(stone, 0, 5.12, 0.14, 0.16, 0.26, 0.16, STONE, bevel=0.03)
    h.box(stone, 0, 3.80, 0.15, 1.12, 0.08, 0.2, STONE)
    for x in (0,):
        h.box(0xF0E7D3, x, 4.36, 0.10, 0.03, 1.1, 0.03, TIMBER, bevel=0.005, step=1)
    for y in (4.12, 4.36, 4.60):
        h.box(0xF0E7D3, 0, y, 0.10, 0.66, 0.026, 0.03, TIMBER, bevel=0.005, step=1)
    h.lamp(0, 4.3, 0.35, 0.6)
    # Porthole in the gable.
    ring = arc(0, 5.74, 0.235, 0, 2 * PI, 24)[:-1]
    h.pane(ring, 0.075)
    h.sweep(0xC79A4B, [(0, 0), (0, 0.07), (0.04, 0.09), (0.09, 0.07), (0.09, 0)], [(x, y, 0.06) for x, y in ring], [(np.cos(a), np.sin(a), 0) for a in np.linspace(0, 2 * PI, 24, endpoint=False)], [(0, 0, 1)] * 24, METAL, closed=True)
    for a in np.linspace(0, 2 * PI, 8, endpoint=False):
        h.turned(0xE0B764, [(0.018, 0), (0.012, 0.012), (0.001, 0.014)], (0.28 * np.cos(a), 5.74 + 0.28 * np.sin(a), 0.14), 6, METAL)
    h.box(0xC79A4B, 0, 5.74, 0.10, 0.47, 0.028, 0.03, METAL, bevel=0.005, step=1)
    h.box(0xC79A4B, 0, 5.74, 0.10, 0.028, 0.47, 0.03, METAL, bevel=0.005, step=1)
    h.lamp(0, 5.74, 0.3, 0.3)
    h.turned(stone, [(0.13, 0), (0.13, 0.05), (0.06, 0.08), (0.12, 0.17), (0.14, 0.24), (0.09, 0.33), (0.001, 0.38)], (0, 6.20, -0.02), 14, STONE)
    for s in (-1, 1):
        h.turned(stone, [(0.12, 0), (0.12, 0.05), (0.05, 0.08), (0.11, 0.16), (0.12, 0.22), (0.07, 0.29), (0.001, 0.32)], (s * 1.45, eave + 0.18, 0.0), 12, STONE)
    # Slates behind the gable.
    h.tiles(lambda u, v: np.stack([(2 * u - 1) * 3.25, eave - 0.05 + v * 0.80, -0.20 - v * 1.05], 1), 26, 8, (0x5E6C7C, 0x6B7988, 0x536070), 'flat', spread=0.10)
    h.box(0x56616D, 0, eave + 0.78, -1.27, 6.5, 0.09, 0.14, METAL)
    for x in (-2.72, 2.72):
        chimney(h, brick, x, -0.95, eave - 0.2, 6.18, 0.70, 0.5, 3, stone)
    # Shopfront.
    board(h, 0x2C5C57, 3.17, 0.42, 0x4F8778)
    for s in (-1, 1):
        x = s * 3.10
        h.box(teal, x, 1.62, 0.10, 0.26, 2.52, 0.16, PAINT)
        for k in (-1, 0, 1):
            h.tube(0x5D9A89, [(x + k * 0.07, 0.72, 0.185), (x + k * 0.07, 2.62, 0.185)], 0.022, 8, PAINT)
        h.box(0x2C5C57, x, 0.44, 0.12, 0.32, 0.46, 0.24, PAINT, bevel=0.02)
        h.box(teal, x, 2.74, 0.12, 0.31, 0.09, 0.24, PAINT, bevel=0.02)
        console(h, 0x4F8778, x, 2.80, 0.24, 0.50, 0.32)
    def window(s):
        h.sash(0, 1.85, 0.92, 1.3, 0.0, 0xEEE4CF, sill=stone, glow=0.6)
        h.sash(0, 4.40, 0.80, 1.05, 0.0, 0xEEE4CF, sill=stone, lit=False)
        for y, w, up in ((1.85, 0.92, 0.65), (4.40, 0.80, 0.53)):
            for i in range(7):
                a = (i - 3) * 0.085
                h.box(rgb(stone) * (0.95 + 0.08 * (i % 2)), (i - 3) * (w + 0.26) / 7, y + up + 0.17 - 0.02 * abs(i - 3), 0.05, (w + 0.24) / 7, 0.21, 0.08, STONE, rz=-a, bevel=0.01, step=1)
        h.tube(0x2E3A3A, [(0.95, 0.3, 0.07), (0.95, 5.0, 0.07)], 0.045, 8, PAINT)
        for y in (0.9, 2.3, 3.7, 4.8):
            h.tube(0x2E3A3A, [(0.95, y, 0.07), (0.95, y + 0.08, 0.07)], 0.058, 8, PAINT)
    sides(h, window)
    for x in (-1.7, 0.1, 1.9):
        h.lamp(x, 3.44, 0.62, 1.0)
    for x in (-1.7, 0.4, 2.2):
        h.lamp(x, 1.9, 0.45, 0.55)
    ivy(h, [(-3.05, 3.55, 0.10), (-3.0, 4.2, 0.10), (-2.92, 4.9, 0.10), (-2.7, 5.25, 0.10)], 0.17, 330, size=0.10)
    ivy(h, [(3.21, 0.3, -1.75), (3.21, 1.8, -1.7), (3.21, 3.2, -1.6), (3.21, 4.4, -1.4)], 0.24, 300, turn_y=HALF)


# ---- 3. Wild Stem Flowers: a cedar shop with a glasshouse on top --------
def florist(h):
    cedar, iron, green = 0xB07C52, 0x33483C, 0x46614C
    base, knee, ridge = 3.62, 4.12, 5.12
    def section(v):
        """(y, z) up the glass: straight, then a quarter curve back to the ridge."""
        k = 0.30
        if v < k:
            return base + (knee - base) * v / k, 0.04
        a = (v - k) / (1 - k) * HALF
        return knee + (ridge - knee) * np.sin(a), 0.04 - 1.10 * (1 - np.cos(a))
    vs = np.linspace(0, 1, 15)
    for lo, hi in ((-3.14, -1.22), (1.22, 3.14)):
        xs = np.linspace(lo, hi, 7)
        h.grid([[(x, *section(v)) for x in (lo, (lo + hi) / 2, hi)] for v in vs], 0xBFE0D0, GLASS)
        for i, x in enumerate(xs):
            h.tube(iron, [(x, section(v)[0], section(v)[1] + 0.015) for v in vs], 0.030 if i in (0, 6) else 0.017, 6)
        for v in (0.30, 0.50, 0.72, 0.90):
            y, z = section(v)
            h.tube(iron, [(lo, y, z + 0.015), (hi, y, z + 0.015)], 0.028 if v == 0.30 else 0.013, 6)
        h.tube(iron, [(lo, ridge, -1.06), (hi, ridge, -1.06)], 0.045, 8)
        # Iron lace along the ridge.
        for i in range(13):
            x = lo + (hi - lo) * i / 12
            h.tube(iron, [(x, ridge, -1.06), (x, ridge + 0.17, -1.06)], [0.013, 0.007], 5)
            h.turned(iron, [(0.001, -0.022), (0.022, 0), (0.001, 0.022)], (x, ridge + 0.19, -1.06), 6)
            if i < 12:
                w = (hi - lo) / 12
                h.tube(iron, [(x + w / 2 + np.cos(a) * w * 0.42, ridge + 0.055 + np.sin(a) * 0.06, -1.06) for a in np.linspace(0, PI, 6)], 0.008, 4)
    # The ends of the wings.
    for s in (-1, 1):
        x = s * 3.14
        h.grid([[(x, section(v)[0], z) for z in (section(v)[1], -1.06)] for v in vs], 0xBFE0D0, GLASS, flip=s > 0)
        for z in (-0.35, -0.72, -1.06):
            y = max(section(v)[0] for v in np.linspace(0, 1, 60) if section(v)[1] >= z - 0.02)
            h.tube(iron, [(x, base, z), (x, y, z)], 0.018, 6)
        h.tube(iron, [(x, knee, 0.04), (x, knee, -1.06)], 0.018, 6)
    # A tall pointed bay in the middle.
    w, spring, tip = 1.20, 4.30, 5.92
    zf = 0.30
    def lancet(k=1.0, n=14):
        side = []
        for t in np.linspace(0, 1, n + 1):
            y = spring + (tip - spring) * t
            x = w * (1 - t ** 1.9) ** 0.62 * (1 - 0.18 * t * (1 - t))
            side.append((x * k, spring + (y - spring) * k + (1 - k) * 0.0))
        return side
    right = lancet()
    outline = [(w, base), *right, *[(-x, y) for x, y in right[-2::-1]], (-w, base)]
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    tri = tessellate_polygon([[Vector((x, y, 0)) for x, y in outline]])
    h.add([(x, y, zf) for x, y in outline], [(0, 0, 1)] * len(outline), tri, 0xBFE0D0, GLASS, [(x, y) for x, y in outline])
    # Its vaulted roof runs back to the ridge.
    vault = [(w, base), *right, *[(-x, y) for x, y in right[-2::-1]], (-w, base)]
    h.grid([[(x, y, z) for x, y in vault] for z in (zf, -0.4, -1.15)], 0x9DBFB4, GLASS, flip=True)
    for z in (zf, -0.10, -0.50, -0.90):
        h.tube(iron, [(x, y, z) for x, y in vault], 0.050 if z == zf else 0.020, 7)
    for i in (4, 8, 11):
        for s in (-1, 1):
            h.tube(iron, [(s * right[i][0], right[i][1], zf), (s * right[i][0], right[i][1], -1.1)], 0.014, 5)
    # Fan tracery.
    for x in (-0.8, -0.4, 0.0, 0.4, 0.8):
        h.tube(iron, [(x, base, zf + 0.01), (x, spring, zf + 0.01)], 0.020, 6)
    h.tube(iron, [(-w, spring, zf + 0.01), (w, spring, zf + 0.01)], 0.034, 6)
    h.tube(iron, [(-w, 3.98, zf + 0.01), (w, 3.98, zf + 0.01)], 0.013, 6)
    hub = arc(0, spring, 0.34, 0, PI, 12)
    h.tube(iron, [(x, y, zf + 0.01) for x, y in hub], 0.022, 6)
    for a in np.linspace(0.32, PI - 0.32, 7):
        c, s = np.cos(a), np.sin(a)
        r = next((r for r in np.linspace(0.4, 1.9, 200) if abs(r * c) > (np.interp(spring + r * s, [q[1] for q in right], [q[0] for q in right]) if spring + r * s < tip else 0)), 1.6)
        h.tube(iron, [(0.34 * c, spring + 0.34 * s, zf + 0.01), (r * c, spring + r * s, zf + 0.01)], 0.015, 5)
    second = arc(0, spring, 0.86, 0.0, PI, 18)
    h.tube(iron, [(x, y, zf + 0.012) for x, y in second], 0.014, 5)
    h.turned(0xC79A4B, [(0.07, 0), (0.05, 0.05), (0.02, 0.09), (0.06, 0.15), (0.02, 0.21), (0.010, 0.40), (0.001, 0.42)], (0, tip - 0.02, zf), 10, METAL)
    # Inside: a glow of leaves, with palms and ferns in front of it.
    h.grid([[(x, y, -1.02 + 0.25 * (abs(x) < 1.2) * 0) for x in np.linspace(-3.1, 3.1, 9)] for y in np.linspace(base - 0.1, 5.02, 5)], 0xFFFFFF, BOKEH, uv=[[(x, y) for x in np.linspace(-3.1, 3.1, 9)] for y in np.linspace(base - 0.1, 5.02, 5)])
    inner = [(x * 0.95, spring + (y - spring) * 0.95) for x, y in vault]
    tri = tessellate_polygon([[Vector((x, y, 0)) for x, y in inner]])
    h.add([(x, y, -0.97) for x, y in inner], [(0, 0, 1)] * len(inner), tri, 0xFFFFFF, BOKEH, inner)
    greens = (0x5E8A4A, 0x7C9E4C, 0x3F6E4A, 0x96A84F, 0x4E8259)
    for i in range(15):
        x = -2.9 + i * 0.415
        fern(h, x, base + 0.02, -0.42 + 0.16 * (i % 3), 0.40 + 0.18 * h.rng.random(), greens[i % 5], 8, 0.8, 1.3)
    for x, s in ((-0.55, 1.0), (0.5, 1.15), (0.05, 1.35), (-2.35, 0.75), (2.3, 0.80)):
        h.tube(0x8A6A48, [(x, base, -0.45), (x + 0.03, base + 0.42 * s, -0.45), (x - 0.02, base + 0.72 * s, -0.42)], [0.045, 0.035, 0.028], 7, TIMBER)
        fern(h, x - 0.02, base + 0.72 * s, -0.42, 0.62 * s, greens[int(s * 7) % 5], 12, 1.0, 0.75)
    for x in (-2.5, -1.6, 1.6, 2.5, 0.75, -0.8):
        bush(h, x, base + 0.13, -0.10, 0.24, 0.15, 0.12, greens[int(abs(x) * 10) % 5], 26, 0.10)
        flowers(h, x, base + 0.28, -0.06, 0.40, 0.18, (0xE8A24A, 0xF1E3BD, 0xD9713F)[int(abs(x) * 10) % 3], 7, 0.030)
    # Cedar parapet, gutter and shingled corners.
    h.box(cedar, 0, 3.52, 0.06, 6.42, 0.20, 0.12, BOARDS)
    h.box(iron, 0, base, 0.05, 6.48, 0.07, 0.20, PAINT)
    h.box(iron, 0, base + 0.01, zf - 0.05, 2.56, 0.08, 0.26, PAINT)
    for s in (-1, 1):
        console(h, iron, s * 1.12, 3.36, 0.10, 0.26, 0.24, 0.05)
    h.box(0x3A3A30, 0, 3.6, -1.05, 6.3, 0.06, 2.0, PAINT)
    h.flank(cedar, 0.2, 3.62, BOARDS)
    board(h, 0x2F3229, 3.17, 0.40, 0x4E5F49)
    # Slim iron columns with leafy capitals and curled brackets.
    for s in (-1, 1):
        x = s * 3.10
        h.turned(green, [(0.15, 0.2), (0.15, 0.42), (0.10, 0.48), (0.085, 0.55), (0.075, 0.9), (0.09, 0.93), (0.07, 0.97), (0.06, 2.45), (0.085, 2.49), (0.06, 2.53), (0.07, 2.62), (0.14, 2.80), (0.15, 2.86), (0.05, 2.88)], (x, 0, 0.20), 14, PAINT, wave=lambda t, y: 0.05 * np.cos(8 * t) * (0.97 < y < 2.45))
        h.box(green, x, 2.92, 0.17, 0.32, 0.08, 0.32, PAINT)
        for i in range(8):
            a = i * PI / 4
            leaf(h, (x + 0.06 * np.sin(a), 2.58, 0.20 + 0.06 * np.cos(a)), (np.sin(a) * 0.5, 1, np.cos(a) * 0.5), 0.26, 0.09, -0.02, 0x5E7D62, 4)
        curl = [(x - s * (0.08 + 0.34 * t) , 2.93 - 0.34 * (1 - t) ** 2, 0.20) for t in np.linspace(0, 1, 8)]
        h.tube(green, curl, 0.020, 6)
        spiral = [(x - s * (0.20 + np.cos(a) * (0.10 - a * 0.012)), 2.80 + np.sin(a) * (0.10 - a * 0.012), 0.20) for a in np.linspace(0, 6.6, 18)]
        h.tube(green, spiral, 0.013, 5)
    def window(s):
        h.sash(0, 1.85, 0.9, 1.1, 0.0, 0x33483C, sill=0x8A5C3A, glow=0.6)
        h.box(0x8A5C3A, 0, 1.12, 0.17, 1.1, 0.20, 0.24, BOARDS)
        bush(h, 0, 1.30, 0.18, 0.5, 0.12, 0.13, 0x5E8A4A, 46, 0.09)
        flowers(h, 0, 1.40, 0.22, 0.9, 0.18, 0xE8A24A, 12)
    sides(h, window)
    for x in (-2.4, -1.5, 0.0, 1.5, 2.4):
        h.lamp(x, 4.35 if x else 4.9, -0.25, 1.2)
    for x in (-2.7, -1.6, -0.5, 0.6, 1.4):
        h.lamp(x, 2.36, 1.02, 0.45)
    h.lamp(1.62, 2.62, 0.4, 0.9)


# ---- 4. Yoru Ramen: bathhouse roofs and a red balcony --------------------
def ramen(h):
    dark, red, cream, tile, gold = 0x3E2C2A, 0xB23A2B, 0xF0DFC0, 0x4E6A86, 0xD9A441
    lift = lambda s, k: k * np.abs(s) ** 3.4
    # Lower roof, broken by a curved gable over the sign.
    def lower(u, v):
        s = 2 * u - 1
        return np.stack([s * (3.52 - 0.22 * v), 3.33 + 0.50 * v ** 1.15 + lift(s, 0.26) * (1 - v), 0.86 - 0.86 * v], 1)
    def part(a, b):
        return lambda u, v: lower(a + (b - a) * np.asarray(u), v)
    kawara(h, part(0, 0.27), 9, tile, 0.042, 4)
    kawara(h, part(0.73, 1), 9, tile, 0.042, 4)
    for s in (-1, 1):
        ends = [lower(np.array([0.5 + s * 0.5]), np.array([v]))[0] for v in np.linspace(0, 1, 6)]
        h.tube(0x36485E, [p + (s * 0.02, 0.05, 0) for p in ends], 0.075, 8, TILE)
        under = [lower(np.array([0.5 + s * a]), np.array([0.0]))[0] + (0, -0.075, -0.05) for a in np.linspace(0.20, 0.5, 9)]
        h.sweep(dark, [(0.03, -0.07), (0.03, 0.05), (-0.05, 0.06)], under, [(0, 0, 1)] * 9, kind=TIMBER)
        for a in np.linspace(0.24, 0.49, 9):
            p = lower(np.array([0.5 + s * a]), np.array([0.05]))[0]
            h.beam(dark, (p[0], p[1] - 0.09, p[2] - 0.02), (p[0], p[1] + 0.22, 0.04), 0.06, 0.08)
    crown = lambda x: 3.60 + 0.60 * (0.5 + 0.5 * np.cos(PI * np.clip(np.abs(x) / 1.42, 0, 1))) + 0.13 * np.clip((np.abs(x) - 1.15) / 0.55, 0, 1) ** 2
    def curved(u, v):
        x = (2 * u - 1) * 1.70
        return np.stack([x, crown(x) + 0.03 * v, 1.24 - 1.18 * v], 1)
    kawara(h, curved, 19, tile, 0.040, 6)
    xs = np.linspace(1.70, -1.70, 33)
    slope = np.gradient(crown(xs), xs)
    outs = [unit((-m, 1.0, 0)) for m in slope]
    path = [(x, crown(x), 1.20) for x in xs]
    h.sweep(0x4A2B26, [(0.0, -0.16), (0.0, 0.06), (-0.17, 0.06), (-0.19, 0.0), (-0.19, -0.16)][::-1], path, outs, [(0, 0, 1)] * 33, TIMBER)
    h.tube(gold, [(x, crown(x) - 0.185 * 1, 1.265) for x in xs], 0.014, 5, METAL)
    h.tube(0x36485E, [(x, crown(x) + 0.055, 1.24) for x in xs], 0.052, 8, TILE)
    face = [(x, crown(x) - 0.15) for x in xs if abs(x) < 1.45]
    h.slab(0x5A2A24, [*face, (-1.42, 3.42), (1.42, 3.42)], 1.02, 1.06, PAINT)
    # The carved pendant under the peak, with waves either side.
    for s in (-1, 1):
        for k, (x, y, r) in enumerate(((0.32, 3.83, 0.13), (0.62, 3.70, 0.10), (0.88, 3.60, 0.075))):
            h.tube(gold, [(s * (x + np.cos(a) * (r - a * r * 0.12)), y + np.sin(a) * (r - a * r * 0.12), 1.075) for a in np.linspace(-0.6, 5.6, 16)], 0.017, 5, METAL)
    h.slab(gold, [(0, 3.60), (0.10, 3.72), (0.16, 3.86), (0.08, 3.98), (0, 4.02), (-0.08, 3.98), (-0.16, 3.86), (-0.10, 3.72)], 1.06, 1.12, METAL)
    h.tube(0x36485E, [(0, crown(0) + 0.08, 1.28), (0, crown(0) + 0.11, 0.1)], 0.075, 8, TILE)
    h.turned(tile, [(0.12, -0.06), (0.15, 0.02), (0.11, 0.12), (0.05, 0.22), (0.001, 0.25)], (0, crown(0) + 0.08, 1.24), 10, TILE)
    for s in (-1, 1):
        h.beam(0x4A2B26, (s * 1.36, 2.70, 0.98), (s * 1.36, 3.55, 1.10), 0.11, 0.11)
    # Upper floor: plaster, posts and paper windows.
    h.wall(cream, -3.08, 3.08, 3.75, 5.2, -0.16, STUCCO)
    h.box(dark, 0, 4.45, -1.2, 6.16, 1.5, 2.0, BOARDS)
    for x in (-3.05, -2.55, -0.22, 0.22, 2.55, 3.05):
        h.box(dark, x, 4.45, -0.12, 0.12, 1.5, 0.14, TIMBER)
    for y in (3.98, 5.10):
        h.box(dark, 0, y, -0.11, 6.2, 0.10, 0.15, TIMBER)
    for cx, lit in ((-1.385, True), (1.385, True)):
        h.pane([(cx - 1.08, 4.06), (cx + 1.08, 4.06), (cx + 1.08, 4.98), (cx - 1.08, 4.98)], -0.10, lit, 0xFFD08A)
        for i in range(17):
            h.box(dark, cx - 1.08 + i * 0.135, 4.52, -0.07, 0.022 if i % 4 else 0.05, 0.92, 0.03, TIMBER, bevel=0.004, step=1)
        for y in (4.28, 4.76):
            h.box(dark, cx, y, -0.07, 2.16, 0.024, 0.035, TIMBER, bevel=0.004, step=1)
        h.lamp(cx, 4.55, 0.10, 1.0)
    # Vermilion balcony.
    h.box(red, 0, 3.96, 0.16, 6.42, 0.08, 0.42, PAINT)
    for i in range(15):
        x = -3.1 + i * 6.2 / 14
        h.box(red, x, 4.18, 0.33, 0.055, 0.44, 0.055, PAINT, step=1)
        if i % 7 == 0:
            h.turned(gold, [(0.045, 0), (0.05, 0.04), (0.03, 0.07), (0.045, 0.11), (0.001, 0.18)], (x, 4.42, 0.33), 10, METAL)
    for y, w in ((4.40, 0.06), (4.24, 0.035), (4.10, 0.035)):
        h.box(red, 0, y, 0.33, 6.36, w, 0.06, PAINT, bevel=0.008)
    for s in (-1, 1):
        for y in (4.40, 4.10):
            h.box(red, s * 3.15, y, 0.08, 0.05, 0.05, 0.5, PAINT, bevel=0.008)
    # The great roof, turned up at the corners.
    def great(u, v):
        s = 2 * u - 1
        return np.stack([s * (3.78 - 0.62 * v), 5.16 + 0.86 * v ** 1.45 + lift(s, 0.42) * (1 - v) ** 1.5, 0.92 - 1.72 * v], 1)
    kawara(h, great, 32, tile, 0.045, 8)
    for s in (-1, 1):
        ends = [great(np.array([0.5 + s * 0.5]), np.array([v]))[0] for v in np.linspace(0, 1, 9)]
        h.tube(0x36485E, [p + (0, 0.05, 0) for p in ends], 0.09, 8, TILE)
        with h.at(0, s * HALF, 0, (s * 3.06, 0, -0.80)):
            h.wall(dark, -1.42, 1.42, 5.0, lambda x: 5.10 + 0.86 * (1 - min(1, abs(x) / 1.72)) ** 1.45, 0, BOARDS, 0.12)
            h.slab(gold, [(0, 5.52), (0.07, 5.60), (0.09, 5.70), (0, 5.80), (-0.09, 5.70), (-0.07, 5.60)], 0.0, 0.04, METAL)
    rear = [great(np.linspace(0, 1, 21), np.full(21, v)) * (1, 1, -1) + (0, 0, -1.60) for v in np.linspace(0, 1, 9)]
    h.grid(rear, tile, TILE, flip=True)
    under = [great(np.array([a]), np.array([0.0]))[0] + (0, -0.10, -0.06) for a in np.linspace(0, 1, 25)]
    h.sweep(dark, [(0.03, -0.08), (0.03, 0.06), (-0.06, 0.07)], under, [(0, 0, 1)] * 25, kind=TIMBER)
    for a in np.linspace(0.02, 0.98, 30):
        p = great(np.array([a]), np.array([0.03]))[0]
        h.beam(0x5B3B33, (p[0], p[1] - 0.12, p[2] - 0.03), (p[0], min(p[1] + 0.06, 5.32), -0.14), 0.055, 0.075)
    for i, (r, y) in enumerate(((0.13, 6.04), (0.105, 6.16), (0.075, 6.26))):
        h.tube(0x36485E if i % 2 else tile, [(-3.14, y + 0.05, -0.80), (-1.5, y, -0.80), (1.5, y, -0.80), (3.14, y + 0.05, -0.80)], r, 9, TILE)
    for s in (-1, 1):
        # Golden fish on the ridge ends keep fires away.
        body = [(s * 3.10, 6.22, -0.80), (s * 3.06, 6.36, -0.79), (s * 2.96, 6.47, -0.80), (s * 2.98, 6.60, -0.80), (s * 3.08, 6.70, -0.80)]
        h.tube(gold, body, [0.10, 0.095, 0.065, 0.040, 0.012], 9, METAL)
        for t in (-0.35, 0.35):
            leaf(h, (s * 3.06, 6.66, -0.80), (s * 0.5 + t, 1, 0), 0.20, 0.10, 0, gold, 4)
    # Triangular gable in the middle of the great roof.
    peak, foot, z0 = 6.06, 5.36, 0.66
    tri = lambda x: foot + (peak - foot) * (1 - np.clip(np.abs(x) / 1.12, 0, 1)) ** 1.18 + 0.07 * np.clip((np.abs(x) - 0.8) / 0.4, 0, 1) ** 2
    for s in (-1, 1):
        kawara(h, (lambda s: lambda u, v: np.stack([s * 1.18 * (1 - np.asarray(v)), tri(1.18 * (1 - np.asarray(v))), z0 - 1.35 * (np.asarray(u) if s > 0 else 1 - np.asarray(u))], 1))(s), 6, tile, 0.034, 5, caps=False)
    gx = np.linspace(1.16, -1.16, 25)
    gs = np.gradient(tri(gx), gx)
    h.sweep(0x4A2B26, [(-0.15, -0.10), (-0.15, 0.03), (-0.13, 0.07), (0.02, 0.07), (0.02, -0.10)][::-1], [(x, tri(x), z0) for x in gx], [unit((-m, 1, 0)) for m in gs], [(0, 0, 1)] * 25, TIMBER)
    h.slab(cream, [*[(x, tri(x) - 0.12) for x in gx if abs(x) < 0.98], (-0.95, foot - 0.05), (0.95, foot - 0.05)], z0 - 0.12, z0 - 0.08, STUCCO)
    for x in np.linspace(-0.6, 0.6, 9):
        top = tri(x) - 0.16
        h.box(dark, x, (top + foot) / 2, z0 - 0.06, 0.028, max(0.03, top - foot), 0.03, TIMBER, bevel=0.004, step=1)
    h.slab(gold, [(0, 5.62), (0.09, 5.72), (0.13, 5.84), (0.06, 5.92), (-0.06, 5.92), (-0.13, 5.84), (-0.09, 5.72)], z0 + 0.05, z0 + 0.09, METAL)
    h.tube(0x36485E, [(0, peak + 0.05, z0 + 0.08), (0, peak + 0.05, -0.75)], 0.07, 8, TILE)
    # Kitchen flue.
    h.tube(0x5B5B62, [(2.45, 5.2, -1.3), (2.45, 6.45, -1.3)], 0.12, 12, METAL)
    h.turned(0x4A4A52, [(0.24, 0), (0.20, 0.06), (0.001, 0.17)], (2.45, 6.52, -1.3), 12, METAL)
    # Posts by the counter.
    for s in (-1, 1):
        h.box(0x4A302B, s * 3.12, 1.72, 0.10, 0.19, 3.0, 0.24, TIMBER)
        h.box(0x7F7B76, s * 3.12, 0.30, 0.11, 0.30, 0.20, 0.34, STONE, bevel=0.03)
    for x in (-2.94, 2.94):
        h.lamp(x, 2.35, 0.80, 1.5)
    for x in (-1.9, -0.6, 0.6):
        h.lamp(x, 2.2, 0.6, 0.8)
    h.flank(0x5A3A30, 0.2, 3.72, BOARDS)
    def window(s):
        h.pane([(-0.50, 1.45), (0.50, 1.45), (0.50, 2.35), (-0.50, 2.35)], 0.02, True, 0xFFD08A)
        for i in range(9):
            h.box(red, -0.50 + i * 0.125, 1.90, 0.05, 0.05 if i in (0, 8) else 0.026, 0.96, 0.05, TIMBER, bevel=0.005, step=1)
        for y in (1.42, 1.72, 2.08, 2.38):
            h.box(red, 0, y, 0.05, 1.12, 0.05 if y in (1.42, 2.38) else 0.026, 0.06, TIMBER, bevel=0.005, step=1)
        for x in (-1.08, 1.08):
            h.box(dark, x, 1.95, 0.02, 0.12, 3.5, 0.10, TIMBER)
        h.box(dark, 0, 2.78, 0.02, 2.2, 0.11, 0.10, TIMBER)
        h.lamp(0, 1.9, 0.3, 0.6)
    sides(h, window)
    for x in (-1.5, 1.5):
        h.lamp(x, 3.2, 1.35, 0.35)


# ---- 5. Port Espresso: a little Venetian palace --------------------------
def espresso(h):
    rose, marble, wine, terracotta, leafy = 0xDB9070, 0xF2E7D2, 0x6D1F2C, 0xC2683F, 0x3F6448
    top = 5.30
    h.wall(rose, -3.2, 3.2, 3.36, top, 0.06, STUCCO, 0.2)
    h.parts[-1]['seed'][:] = 0.95  # worn down to the brick here and there
    h.flank(rose, 0.2, top, STUCCO)
    for part in h.parts[-2:]:
        part['seed'][:] = 0.95
    h.cornice(marble, 3.56, [(0, -0.05), (0.05, -0.04), (0.08, 0.0), (0.08, 0.05), (0, 0.08)])
    # Four tall lights in a marble screen, with quatrefoils above.
    sill, w, gap, tall = 3.84, 0.44, 0.60, 0.98
    lights, holes = [], []
    for i in range(4):
        x = (i - 1.5) * gap
        head = ogee(x, sill + 0.60, w, 0.42)
        hole = [(x + w / 2, sill), *head, (x - w / 2, sill)]
        holes.append(hole)
        lights.append(x)
        h.pane(hole, 0.085, True, 0xFFC27A)
    for i in range(3):
        x = (i - 1) * gap
        holes.append([(x + 0.088 * (1 + 0.45 * np.cos(4 * a)) * np.cos(a), sill + 1.06 + 0.088 * (1 + 0.45 * np.cos(4 * a)) * np.sin(a)) for a in np.linspace(0, 2 * PI, 28, endpoint=False)])
        h.pane([(x - 0.13, sill + 0.93), (x + 0.13, sill + 0.93), (x + 0.13, sill + 1.19), (x - 0.13, sill + 1.19)], 0.085, True, 0xFFC27A)
    h.slab(marble, [(1.34, sill), (1.34, sill + 1.27), (-1.34, sill + 1.27), (-1.34, sill)], 0.06, 0.18, STONE, holes)
    for i in range(5):
        x = (i - 2) * gap
        h.turned(marble, [(0.075, 0), (0.075, 0.035), (0.05, 0.06), (0.042, 0.10), (0.040, 0.48), (0.055, 0.50), (0.045, 0.52), (0.085, 0.62), (0.085, 0.65), (0.02, 0.66)], (x, sill, 0.20), 12, STONE)
    h.sweep(marble, [(0, -0.05), (0.05, -0.04), (0.05, 0.03), (0.10, 0.06), (0.10, 0.10), (0, 0.12)], [(-1.36, sill + 1.28, 0.08), (-1.36, sill + 1.28, 0.18), (1.36, sill + 1.28, 0.18), (1.36, sill + 1.28, 0.08)], [(-1, 0, 0), (-1, 0, 1), (1, 0, 1), (1, 0, 0)])
    for i in range(4):
        x = lights[i]
        h.box(0x4A3A2C, x, sill + 0.42, 0.11, 0.020, 0.84, 0.02, TIMBER, bevel=0.003, step=1)
        for y in (0.28, 0.58):
            h.box(0x4A3A2C, x, sill + y, 0.11, w, 0.018, 0.02, TIMBER, bevel=0.003, step=1)
        h.lamp(x, sill + 0.5, 0.42, 0.42)
    # Balcony on lion-paw corbels.
    h.box(marble, 0, sill - 0.06, 0.32, 3.0, 0.10, 0.62, STONE, bevel=0.025)
    for x in (-1.25, -0.42, 0.42, 1.25):
        console(h, marble, x, sill - 0.40, 0.15, 0.30, 0.46, 0.06, STONE)
    rail = 0.58
    for i in range(17):
        x = -1.36 + i * 2.72 / 16
        if i % 8 == 0:
            h.box(marble, x, sill + 0.20, rail, 0.12, 0.44, 0.12, STONE)
            h.turned(marble, [(0.075, 0), (0.05, 0.03), (0.075, 0.09), (0.05, 0.15), (0.001, 0.17)], (x, sill + 0.44, rail), 10, STONE)
        else:
            h.turned(marble, [(0.038, 0), (0.022, 0.04), (0.046, 0.14), (0.022, 0.25), (0.036, 0.31)], (x, sill, rail), 8, STONE)
    h.box(marble, 0, sill + 0.355, rail, 2.84, 0.075, 0.13, STONE, bevel=0.02)
    for s in (-1, 1):
        h.box(marble, s * 1.36, sill + 0.355, 0.36, 0.11, 0.07, 0.44, STONE)
        for z in (0.26, 0.42):
            h.turned(marble, [(0.036, 0), (0.022, 0.04), (0.046, 0.14), (0.022, 0.25), (0.036, 0.31)], (s * 1.36, sill, z), 8, STONE)
        # Single windows with green shutters.
        x = s * 2.32
        hole = [(x + 0.24, sill + 0.02), *ogee(x, sill + 0.64, 0.48, 0.44), (x - 0.24, sill + 0.02)]
        h.pane(hole, 0.078, s < 0, None)
        big = [(x + 0.33, sill - 0.04), *ogee(x, sill + 0.62, 0.66, 0.62), (x - 0.33, sill - 0.04)]
        h.slab(marble, big, 0.06, 0.15, STONE, [hole])
        h.box(0x4A3A2C, x, sill + 0.42, 0.10, 0.022, 0.86, 0.02, TIMBER, bevel=0.003, step=1)
        for y in (0.3, 0.6):
            h.box(0x4A3A2C, x, sill + y, 0.10, 0.48, 0.02, 0.02, TIMBER, bevel=0.003, step=1)
        for k in (-1, 1):
            cx = x + k * 0.485
            h.box(leafy, cx, sill + 0.33, 0.10, 0.27, 0.74, 0.04, PAINT, ry=-k * 0.12)
            for i in range(9):
                h.box(0x55805A, cx, sill + 0.03 + i * 0.075, 0.125, 0.21, 0.035, 0.025, PAINT, rx=0.4, ry=-k * 0.12, bevel=0.005, step=1)
        h.box(terracotta, x, sill - 0.02, 0.24, 0.66, 0.13, 0.17, PAINT)
        bush(h, x, sill + 0.09, 0.25, 0.33, 0.08, 0.09, 0x5E8A4A, 34, 0.075)
        flowers(h, x, sill + 0.15, 0.29, 0.58, 0.14, 0xD8433A, 14)
        if s < 0:
            h.lamp(x, sill + 0.5, 0.35, 0.5)
    for x in (-0.95, 0.0, 0.95):
        bush(h, x, sill + 0.33, rail + 0.07, 0.26, 0.10, 0.08, 0x6B9150, 26, 0.075)
        flowers(h, x, sill + 0.36, rail + 0.12, 0.46, 0.10, 0xE05A48, 11)
    # Pierced battlements along the top.
    h.cornice(marble, top - 0.02, [(0, -0.12), (0.04, -0.10), (0.06, -0.04), (0.15, 0.0), (0.15, 0.05), (0.0, 0.08)])
    for i in range(23):
        h.box(marble, -3.12 + i * 0.283, top - 0.11, 0.13, 0.09, 0.11, 0.10, STONE, bevel=0.015, step=1)
    for i in range(17):
        x = -3.04 + i * 0.38
        if abs(x) < 0.80:
            continue
        high = 0.52 if i % 2 == 0 else 0.34
        half = [(0.15, 0), (0.15, 0.06), (0.06, 0.10), (0.06, 0.15), (0.14, 0.20), (0.15, 0.26), (0.06, high - 0.08), (0, high)]
        h.slab(marble, [(x + a, top + 0.06 + b) for a, b in half] + [(x - a, top + 0.06 + b) for a, b in half[-2::-1]], -0.02, 0.09, STONE)
        if i % 2 == 0:
            h.turned(marble, [(0.032, 0), (0.036, 0.03), (0.001, 0.07)], (x, top + 0.06 + high, 0.035), 8, STONE)
    # Crest for the enamel sign.
    crest = [(0.86, top + 0.04), (0.80, top + 0.22), (0.60, top + 0.34), *arc(0, top + 0.44, 0.60, 0.05, PI - 0.05, 18), (-0.60, top + 0.34), (-0.80, top + 0.22), (-0.86, top + 0.04)]
    h.slab(marble, crest, -0.04, 0.12, STONE)
    ring = arc(0, top + 0.44, 0.50, 0, 2 * PI, 30)[:-1]
    h.sweep(0xCAA257, [(0, 0), (0, 0.07), (0.05, 0.08), (0.06, 0)], [(x, y, 0.12) for x, y in ring], [(np.cos(a), np.sin(a), 0) for a in np.linspace(0, 2 * PI, 30, endpoint=False)], [(0, 0, 1)] * 30, METAL, closed=True)
    h.turned(marble, [(0.09, 0), (0.05, 0.05), (0.09, 0.13), (0.05, 0.21), (0.001, 0.26)], (0, top + 1.02, 0.04), 12, STONE)
    # Shallow pantile roof and a flowerpot chimney.
    kawara(h, lambda u, v: np.stack([(2 * np.asarray(u) - 1) * 3.2, top + 0.10 + 0.42 * np.asarray(v), -0.08 - 1.3 * np.asarray(v)], 1), 26, terracotta, 0.055, 7, caps=False, edge=0x9A4E32)
    for x, y in ((2.35, 5.98), (-2.2, 5.86)):
        h.box(rose, x, (top + y) / 2, -0.75, 0.34, y - top, 0.34, STUCCO)
        h.turned(rose, [(0.20, 0), (0.22, 0.03), (0.19, 0.05), (0.33, 0.36), (0.35, 0.36), (0.35, 0.41), (0.28, 0.42)], (x, y, -0.75), 14, STUCCO)
    # Barley-sugar columns either side of the shop.
    board(h, 0x5D1A26, 3.17, 0.42, 0xCAA257)
    for s in (-1, 1):
        x = s * 3.08
        h.box(wine, x, 0.52, 0.17, 0.34, 0.64, 0.34, PAINT, bevel=0.02)
        h.box(0xCAA257, x, 0.52, 0.345, 0.20, 0.38, 0.012, METAL, bevel=0.004)
        h.box(wine, x, 0.52, 0.350, 0.17, 0.35, 0.014, PAINT, bevel=0.004)
        ys = np.linspace(0.95, 2.58, 46)
        h.turned(0x8E3140, [(0.088, y) for y in ys], (x, 0, 0.18), 14, PAINT, wave=lambda t, y: 0.26 * np.sin(t - y * 15))
        h.turned(0xCAA257, [(0.14, 0.84), (0.14, 0.88), (0.10, 0.92), (0.12, 0.95), (0.08, 0.97)], (x, 0, 0.18), 14, METAL)
        h.turned(0xCAA257, [(0.09, 2.56), (0.11, 2.59), (0.085, 2.63), (0.11, 2.74), (0.17, 2.85), (0.17, 2.90)], (x, 0, 0.18), 14, METAL, wave=lambda t, y: 0.07 * np.cos(8 * t) * (y > 2.6))
    def window(s):
        h.sash(0, 1.85, 0.92, 1.3, 0.0, 0x4D6B4C, sill=marble, columns=2, rows=3, glow=0.6)
        for k in (-1, 1):
            h.box(leafy, k * 0.72, 1.85, 0.05, 0.36, 1.4, 0.05, PAINT)
            for i in range(14):
                h.box(0x55805A, k * 0.72, 1.24 + i * 0.094, 0.08, 0.29, 0.045, 0.03, PAINT, rx=0.4, bevel=0.005, step=1)
        x = 0
        hole = [(x + 0.24, 3.86), *ogee(x, 4.48, 0.48, 0.44), (x - 0.24, 3.86)]
        h.pane(hole, 0.02, s > 0)
        h.slab(marble, [(x + 0.33, 3.80), *ogee(x, 4.46, 0.66, 0.62), (x - 0.33, 3.80)], 0.0, 0.09, STONE, [hole])
    sides(h, window)
    for x in (-3.13, 3.13):
        h.lamp(x, 2.55, 0.42, 1.0)
    for x in (-2.4, -1.2, 0, 1.2, 2.4):
        h.lamp(x, 3.45, 0.52, 0.75)
    h.lamp(0, top + 0.44, 0.6, 0.6)
    ivy(h, [(3.10, 3.65, 0.10), (3.02, 4.3, 0.10), (3.05, 4.9, 0.10), (2.85, 5.25, 0.12)], 0.13, 170, 0x6B9150)
    ivy(h, [(3.21, 0.3, -1.8), (3.21, 2.2, -1.75), (3.21, 4.0, -1.5)], 0.22, 240, 0x6B9150, turn_y=HALF)


# ---- 6. Corner Page Books: a house that has settled ---------------------
def bookshop(h):
    oak, cream, green, clay = 0x4B362A, 0xF4E8CF, 0x2F5A49, (0xA8573B, 0xB9674A, 0x8F4A36, 0xC07A55)
    z1, z2 = 0.30, 0.60
    floor, eave = 3.42, 4.62
    gx, gw, peak = -1.22, 1.92, 6.36
    def warp(p):
        q = p.copy()
        up = np.clip(p[:, 1] - 3.40, 0, None)
        q[:, 0] += 0.045 * up ** 1.6 + 0.045 * np.sin(up * 2.1)
        q[:, 1] += up / (up + 0.5) * (0.055 * np.sin(p[:, 0] * 1.05 + 0.5) - 0.030 * p[:, 0] * 0.5 + 0.02 * np.sin(p[:, 0] * 3.1))
        q[:, 2] += up / (up + 0.4) * 0.03 * np.sin(p[:, 0] * 1.4)
        return q
    h.warp = warp
    beam = lambda a, b, w=0.13, d=0.09, c=oak: h.beam(rgb(c) * (0.88 + 0.26 * h.rng.random()), a, b, w, d, TIMBER)
    def bend(a, b, bow, z, w=0.12):
        a, b = np.array(a, float), np.array(b, float)
        n = np.array([-(b - a)[1], (b - a)[0]])
        pts = [a + (b - a) * t + n * bow * np.sin(PI * t) for t in np.linspace(0, 1, 5)]
        for p, q in zip(pts, pts[1:]):
            d = (q - p) * 0.06
            beam((*(p - d), z), (*(q + d), z), w, 0.07)
    # First floor, pushed out over the shop on beam ends.
    h.wall(cream, -3.2, 3.2, floor, eave + 0.05, z1, STUCCO, 0.2)
    h.flank(cream, 3.36, eave, STUCCO, 3.2, BACK, z1)
    for i in range(13):
        x = -3.0 + i * 0.5
        h.box(rgb(oak) * (0.85 + 0.3 * h.rng.random()), x, floor - 0.04, 0.22, 0.15, 0.15, 0.40, TIMBER, bevel=0.03)
    beam((-3.28, floor + 0.06, z1 + 0.05), (3.28, floor + 0.06, z1 + 0.05), 0.17, 0.16)
    beam((-3.28, eave - 0.02, z1 + 0.04), (3.28, eave - 0.02, z1 + 0.04), 0.16, 0.13)
    for x in (-3.13, -2.36, -0.36, 0.10, 0.55, 2.52, 3.13):
        beam((x, floor + 0.1, z1 + 0.03), (x + h.rng.uniform(-0.03, 0.03), eave - 0.05, z1 + 0.03))
    bend((-3.08, floor + 0.14), (-2.42, eave - 0.12), -0.16, z1 + 0.02)
    bend((3.08, floor + 0.14), (2.58, eave - 0.12), 0.16, z1 + 0.02)
    # Herringbone brick in two of the panels.
    for x0, x1 in ((-0.30, 0.04), (0.16, 0.49)):
        for j in range(12):
            for i in range(4):
                a = PI / 4 if i % 2 else -PI / 4
                x = x0 + 0.045 + i * (x1 - x0 - 0.09) / 3
                y = floor + 0.19 + j * 0.085
                h.box(rgb(clay[(i + j) % 4]) * (0.85 + 0.3 * h.rng.random()), x, y, z1 + 0.012, 0.115, 0.045, 0.03, STONE, rz=a, bevel=0.006, step=1)
    def leaded(x, y, w, high, z, lit, cols, frame=oak, glow=0.6):
        """Diamond panes between oak mullions."""
        h.pane([(x - w / 2, y - high / 2), (x + w / 2, y - high / 2), (x + w / 2, y + high / 2), (x - w / 2, y + high / 2)], z, lit)
        cw = w / cols
        for i in range(cols + 1):
            h.box(frame, x - w / 2 + i * cw, y, z + 0.035, 0.055, high + 0.08, 0.08, TIMBER, step=1)
        for s in (-1, 1):
            h.box(frame, x, y + s * high / 2, z + 0.035, w + 0.10, 0.07, 0.09, TIMBER)
        for i in range(cols):
            l, r, b, t = x - w / 2 + i * cw, x - w / 2 + (i + 1) * cw, y - high / 2, y + high / 2
            n = int(high / 0.13)
            for s in (-1, 1):
                for k in range(-3, n + 4):
                    # A slanting lead, clipped to its pane.
                    y0 = b + k * 0.15
                    pts = []
                    for t_ in np.linspace(0, 1, 13):
                        px, py = l + (r - l) * t_, y0 + s * (t_ - 0.5) * cw * 1.25
                        if b <= py <= t:
                            pts.append((px, py, z + 0.012))
                    if len(pts) > 2:
                        h.tube(0x3A3A3C, [pts[0], pts[-1]], 0.0055, 4, PAINT)
        if lit:
            h.lamp(x, y, z + 0.3, glow)
    # A bay window on the left, a wide casement on the right.
    bx, bw = -1.36, 1.66
    h.box(oak, bx, floor + 0.17, z1 + 0.16, bw + 0.14, 0.12, 0.34, TIMBER)
    h.sweep(oak, [(-0.24, -0.26), (-0.10, -0.16), (0.0, -0.02), (0.02, 0.0)], [(bx - bw / 2, floor + 0.13, z1), (bx - bw / 2, floor + 0.13, z1 + 0.30), (bx + bw / 2, floor + 0.13, z1 + 0.30), (bx + bw / 2, floor + 0.13, z1)], [(-1, 0, 0), (-1, 0, 1), (1, 0, 1), (1, 0, 0)], kind=TIMBER)
    leaded(bx, floor + 0.64, bw, 0.74, z1 + 0.28, True, 4)
    for s in (-1, 1):
        with h.at(0, s * HALF, 0, (bx + s * bw / 2, 0, z1 + 0.15)):
            leaded(0, floor + 0.64, 0.24, 0.74, 0.0, True, 1, glow=0)
    leaded(1.54, floor + 0.62, 1.66, 0.76, z1 + 0.03, True, 4)
    h.box(oak, 1.54, floor + 0.18, z1 + 0.10, 1.86, 0.07, 0.20, TIMBER)
    # The gabled upper room leans out further still.
    def slope(x):
        return eave + 0.02 + (peak - eave) * (1 - abs(x - gx) / gw)
    h.wall(cream, gx - gw + 0.05, gx + gw - 0.05, eave + 0.02, lambda x: max(eave + 0.05, slope(x)), z2, STUCCO, 0.14)
    for i in range(8):
        x = gx - gw + 0.24 + i * 0.49
        h.box(rgb(oak) * (0.85 + 0.3 * h.rng.random()), x, eave - 0.05, 0.50, 0.13, 0.13, 0.36, TIMBER, bevel=0.03)
    beam((gx - gw - 0.02, eave + 0.05, z2 + 0.04), (gx + gw + 0.02, eave + 0.05, z2 + 0.04), 0.16, 0.14)
    leaded(gx, eave + 0.56, 1.02, 0.56, z2 + 0.05, True, 3)
    h.box(oak, gx, eave + 0.23, z2 + 0.13, 1.24, 0.07, 0.22, TIMBER)
    for s in (-1, 1):
        beam((gx + s * 0.60, eave + 0.1, z2 + 0.03), (gx + s * 0.60, slope(gx + 0.60) - 0.04, z2 + 0.03))
        beam((gx + s * 1.12, eave + 0.1, z2 + 0.03), (gx + s * 1.12, slope(gx + 1.12) - 0.04, z2 + 0.03), 0.11)
        bend((gx + s * 1.62, eave + 0.12), (gx + s * 1.16, eave + 0.52), s * 0.12, z2 + 0.02, 0.10)
        bend((gx + s * 0.55, eave + 0.98), (gx + s * 0.06, peak - 0.42), -s * 0.14, z2 + 0.02, 0.10)
    beam((gx - 1.02, eave + 0.92, z2 + 0.04), (gx + 1.02, eave + 0.92, z2 + 0.04), 0.12)
    beam((gx, eave + 0.95, z2 + 0.035), (gx, peak - 0.12, z2 + 0.035), 0.12)
    # Clay tiles: the main roof, then the gable's two slopes.
    ridge_y, ridge_z = 5.86, -0.86
    def main(u, v):
        u, v = np.asarray(u), np.asarray(v)
        x = (2 * u - 1) * 3.48
        sag = -0.10 * np.sin(PI * u) * v
        return np.stack([x, eave - 0.12 + (ridge_y - eave + 0.12) * v ** 0.94 + sag, 0.80 - (0.80 - ridge_z) * v], 1)
    hide = lambda u, v: abs((2 * u - 1) * 3.48 - gx) < gw * (1 - (v * (ridge_y - eave) + eave - 0.12 - eave) / (peak - eave)) - 0.10 and v < 0.93
    h.tiles(main, 34, 15, clay, 'round', 0.030, spread=0.16, jitter=0.9, skip=hide)
    h.grid([[main([u], [v])[0] - (0, 0.05, 0.02) for u in np.linspace(0, 1, 12)] for v in np.linspace(0, 1, 6)], 0x5A3428, TILE)
    for s in (-1, 1):
        def side(u, v, s=s):
            u, v = np.asarray(u), np.asarray(v)
            k = u if s > 0 else 1 - u
            return np.stack([gx + s * (gw + 0.26) * (1 - v), eave - 0.16 + (peak + 0.10 - eave + 0.16) * v - 0.04 * np.sin(PI * v), z2 + 0.34 - 2.0 * k], 1)
        h.tiles(side, 15, 14, clay, 'round', 0.030, spread=0.16, jitter=0.9)
        h.grid([[side([u], [v])[0] - (0, 0.05, 0) for u in np.linspace(0, 1, 5)] for v in np.linspace(0, 1, 7)], 0x5A3428, TILE)
        # Carved bargeboard.
        ends = [side([0.02 if s > 0 else 0.98], [v])[0] for v in np.linspace(0, 1, 9)]
        for a, b in zip(ends, ends[1:]):
            beam(a + (0, -0.09, -0.02), b + (0, -0.09, -0.02), 0.17, 0.06, 0x5D4433)
        for v in np.linspace(0.04, 0.94, 15):
            p = side([0.02 if s > 0 else 0.98], [v])[0]
            h.turned(0x5D4433, [(0.001, -0.05), (0.045, -0.02), (0.045, 0.02), (0.001, 0.05)], (p[0], p[1] - 0.19, p[2] - 0.02), 8, TIMBER)
    h.tube(0x8F4A36, [(gx, peak + 0.12, z2 + 0.36 - 0.24 * i) for i in range(9)], [0.085, 0.075] * 4 + [0.08], 8, TILE)
    h.tube(0x8F4A36, [(x, ridge_y + 0.03 - 0.10 * np.sin(PI * (x + 3.48) / 6.96), ridge_z) for x in np.linspace(-3.5, 3.5, 29)], [0.09, 0.078] * 14 + [0.09], 8, TILE)
    h.turned(oak, [(0.05, 0), (0.06, 0.06), (0.03, 0.10), (0.055, 0.17), (0.02, 0.26), (0.001, 0.34)], (gx, peak + 0.12, z2 + 0.32), 8, TIMBER)
    # A little dormer, and a chimney with twisted stacks.
    dx, dy = 1.80, 4.92
    h.wall(cream, dx - 0.40, dx + 0.40, dy - 0.14, lambda x: dy + 0.40 + 0.40 * (1 - abs(x - dx) / 0.40), 0.52, STUCCO, 0.12)
    leaded(dx, dy + 0.18, 0.50, 0.42, 0.54, False, 2)
    for s in (-1, 1):
        beam((dx + s * 0.38, dy - 0.14, 0.54), (dx + s * 0.38, dy + 0.42, 0.54), 0.10)
        slant = lambda u, v, s=s: np.stack([dx + s * 0.62 * (1 - np.asarray(v)), dy + 0.32 + 0.58 * np.asarray(v), 0.72 - 1.3 * (np.asarray(u) if s > 0 else 1 - np.asarray(u))], 1)
        h.tiles(slant, 9, 5, clay, 'round', 0.028, spread=0.16)
        h.grid([[slant([u], [v])[0] - (0, 0.05, 0) for u in (0, 0.5, 1)] for v in (0, 0.5, 1)], 0x5A3428, TILE)
        beam((dx + s * 0.62, dy + 0.25, 0.70), (dx, dy + 0.84, 0.70), 0.10, 0.05, 0x5D4433)
        h.grid([[(dx + s * 0.40, y, z) for z in (0.52, -0.3)] for y in (dy - 0.14, dy + 0.42)], cream, STUCCO, flip=s > 0)
    h.box(0xA65B42, 2.72, 5.55, -0.72, 0.80, 0.95, 0.52, BRICK, step=0.25)
    h.box(0x8E4C38, 2.72, 6.04, -0.72, 0.92, 0.10, 0.62, BRICK)
    for s in (-1, 1):
        h.turned(0xA65B42, [(0.15, y) for y in np.linspace(0, 0.62, 22)], (2.72 + s * 0.19, 6.08, -0.72), 14, BRICK, wave=lambda t, y: 0.17 * np.sin(4 * t + y * 11))
        h.turned(0x8E4C38, [(0.16, 0), (0.20, 0.05), (0.20, 0.10), (0.12, 0.12)], (2.72 + s * 0.19, 6.68, -0.72), 12, STONE)
    # Shop: carved oak posts under a green board.
    h.flank(0x9B6B52, 0.2, 3.4, BRICK)
    board(h, 0x23463A, 3.13, 0.38, 0x376653)
    for s in (-1, 1):
        x = s * 3.10
        h.box(green, x, 1.55, 0.12, 0.24, 2.4, 0.22, TIMBER, bevel=0.03)
        h.turned(0x3E7059, [(0.05, 0.9), (0.08, 0.98), (0.05, 1.06), (0.04, 1.5), (0.055, 2.0), (0.085, 2.10), (0.05, 2.20)], (x, 0, 0.24), 10, PAINT)
        h.box(0x23463A, x, 0.42, 0.13, 0.32, 0.44, 0.32, PAINT, bevel=0.03)
        console(h, 0x376653, x, 2.55, 0.20, 0.56, 0.36, 0.14)
    def window(s):
        h.sash(0, 1.85, 0.92, 1.3, 0.0, 0x2F5A49, columns=3, rows=4, sill=0xC8B99C, glow=0.6)
        for x in (-0.86, -0.1, 0.9):
            beam((x, 3.45, 0.02), (x, eave, 0.02), 0.13)
        beam((-1.1, 3.95, 0.02), (1.2, 3.95, 0.02), 0.11)
        bend((-0.8, 3.5), (-0.16, 3.9), 0.1, 0.015, 0.1)
        # End of the roof.
        h.wall(cream, -1.12, 1.25, eave, lambda x: eave + max(0.02, (ridge_y - eave) * (1 - abs((x if s < 0 else x) - (0.09 if s < 0 else 0.09) * 1) / 1.55)), 0.02, STUCCO, 0.2)
        rise = lambda x: eave + (ridge_y - eave) * (1 - abs(x - 0.09) / 1.55)
        for x in (-0.62, 0.09, 0.80):
            beam((x, eave, 0.05), (x, rise(x) - 0.03, 0.05), 0.12)
        beam((-0.72, 5.16, 0.055), (0.90, 5.16, 0.055), 0.12)
        for k in (-1, 1):
            bend((0.09 + k * 0.10, 5.22), (0.09 + k * 0.55, 5.40), -k * 0.10, 0.045, 0.09)
            bend((0.09 + k * 0.64, 4.72), (0.09 + k * 0.12, 5.08), k * 0.12, 0.045, 0.10)
            for j in range(6):
                a, b = 0.09 + k * 1.58 * (1 - j / 6), 0.09 + k * 1.58 * (1 - (j + 1) / 6)
                beam((a, rise(a) + 0.02, 0.09), (b, rise(b) + 0.02, 0.09), 0.15, 0.08, 0x5D4433)
    sides(h, window)
    for x in (-3.12, 1.2):
        h.lamp(x, 2.5, 0.42, 1.0)
    for x in (-2.0, -0.4, 1.8):
        h.lamp(x, 1.9, 0.4, 0.55)
    ivy(h, [(3.05, 3.52, 0.40), (3.0, 4.0, 0.40), (2.85, 4.5, 0.42)], 0.13, 150, 0x7A9A48)
    ivy(h, [(3.21, 0.3, -1.75), (3.21, 2.2, -1.65), (3.22, 4.3, -1.3)], 0.26, 300, 0x7A9A48, turn_y=HALF)


# ---- 7. Golden Crust: limestone, fish-scale slates and a turret ----------
def bakery(h):
    lime, slate, zinc, gold = 0xF3E6CB, (0x7F92AE, 0x8FA2BC, 0x6E819E, 0x9AA9BE), 0x7E8FA3, 0xE0B04A
    low, high = 3.72, 5.10
    h.wall(lime, -3.2, 3.2, 3.36, low, 0.06, STONE, 0.2)
    h.flank(lime, 0.2, low, STONE)
    for y in np.arange(0.55, 3.6, 0.36):
        for s in (-1, 1):
            h.box(rgb(lime) * 0.80, s * 3.2, y, -1.0, 0.012, 0.022, 2.12, STONE, bevel=0.003, step=0.6)
    h.cornice(lime, low - 0.02, [(0, -0.16), (0.05, -0.14), (0.07, -0.06), (0.16, -0.02), (0.24, 0.03), (0.24, 0.08), (0, 0.12)])
    for i in range(25):
        h.box(lime, -3.12 + i * 0.26, low - 0.12, 0.15, 0.11, 0.11, 0.15, STONE, bevel=0.02, step=1)
    # A bell-shaped mansard.
    flare = lambda v: (1 - v) ** 2.3
    front = lambda u, v: np.stack([(2 * np.asarray(u) - 1) * (2.92 + 0.42 * flare(np.asarray(v))), low + 0.06 + (high - low) * np.asarray(v), -0.50 + 0.76 * flare(np.asarray(v))], 1)
    h.tiles(front, 38, 13, slate, 'scale', 0.022, spread=0.12)
    h.grid([[front([u], [v])[0] - (0, 0, 0.03) for u in np.linspace(0, 1, 14)] for v in np.linspace(0, 1, 9)], 0x4F5E76, TILE)
    for s in (-1, 1):
        flank = lambda u, v, s=s: np.stack([s * (2.92 + 0.42 * flare(np.asarray(v))), low + 0.06 + (high - low) * np.asarray(v), -0.50 + 0.76 * flare(np.asarray(v)) - (1.75 + 0.6 * flare(np.asarray(v))) * (np.asarray(u) if s > 0 else 1 - np.asarray(u))], 1)
        h.tiles(flank, 14, 13, slate, 'scale', 0.022, spread=0.12)
        h.grid([[flank([u], [v])[0] - (s * 0.03, 0, 0) for u in np.linspace(0, 1, 5)] for v in np.linspace(0, 1, 9)], 0x4F5E76, TILE)
        h.tube(zinc, [front([0.5 + s * 0.5], [v])[0] + (0, 0.02, 0.02) for v in np.linspace(0, 1, 12)], 0.045, 8, METAL)
    h.box(zinc, 0, high + 0.05, -1.3, 5.9, 0.10, 1.7, METAL)
    h.sweep(zinc, [(0, -0.08), (0.07, -0.05), (0.09, 0.02), (0.05, 0.09), (0, 0.11)], [(-2.96, high + 0.06, -2.1), (-2.96, high + 0.06, -0.50), (2.96, high + 0.06, -0.50), (2.96, high + 0.06, -2.1)], [(-1, 0, 0), (-1, 0, 1), (1, 0, 1), (1, 0, 0)], kind=METAL)
    # Iron lace on the roof edge.
    for i in range(30):
        x = -2.88 + i * 0.155
        if x > 1.6:
            break
        h.tube(0x3B4656, [(x, high + 0.15, -0.46), (x, high + 0.32, -0.46)], [0.010, 0.006], 4)
        h.turned(0x3B4656, [(0.001, -0.02), (0.018, 0), (0.001, 0.03)], (x, high + 0.33, -0.46), 5)
        h.tube(0x3B4656, [(x + 0.078 + np.cos(a) * 0.062, high + 0.17 + np.sin(a) * 0.075, -0.46) for a in np.linspace(0, PI, 6)], 0.007, 4)
    # Two stone dormers with curled pediments.
    for x, lit in ((-2.12, True), (-0.42, True)):
        z = 0.24
        y = 3.94
        w = 0.60
        head = [(x + w / 2, y), (x + w / 2, y + 0.62), *arc(x, y + 0.62, w / 2, 0, PI, 12)[1:-1], (x - w / 2, y + 0.62), (x - w / 2, y)]
        h.pane(head, z - 0.05, lit)
        body = [(x + 0.50, y - 0.10), (x + 0.44, y + 0.12), (x + 0.44, y + 0.74), (x + 0.40, y + 0.96), (x - 0.40, y + 0.96), (x - 0.44, y + 0.74), (x - 0.44, y + 0.12), (x - 0.50, y - 0.10)]
        h.slab(lime, body, z - 0.75, z + 0.03, STONE, [head])
        h.sweep(lime, [(-0.02, -0.02), (0.05, -0.02), (0.05, 0.05), (-0.02, 0.06)], [(px, py, z + 0.03) for px, py in head], [(1, 0, 0)] * 2 + [(np.cos(a), np.sin(a), 0) for a in np.linspace(0, PI, 13)[1:-1]] + [(-1, 0, 0)] * 2, [(0, 0, 1)] * len(head))
        curve = [(x + 0.52 * np.cos(a), y + 0.94 + 0.34 * np.sin(a)) for a in np.linspace(0, PI, 17)]
        h.slab(lime, curve, z - 0.7, z + 0.02, STONE)
        h.sweep(lime, [(-0.06, 0), (-0.02, 0.05), (0.03, 0.09), (0.05, 0.09), (0.05, -0.75)][::-1], [(px, py, z) for px, py in curve], [(np.cos(a), np.sin(a) * 1.3, 0) for a in np.linspace(0, PI, 17)], [(0, 0, 1)] * 17)
        h.turned(lime, [(0.07, 0), (0.09, 0.06), (0.05, 0.13), (0.001, 0.16)], (x, y + 1.28, z), 10, STONE)
        for s in (-1, 1):
            h.tube(lime, [(x + s * (0.52 + np.cos(a) * (0.11 - a * 0.013)), y + 0.02 + np.sin(a) * (0.11 - a * 0.013), z - 0.02) for a in np.linspace(0, 6, 16)], 0.030, 6, STONE)
        h.tube(gold, [(x + 0.10 * np.cos(a), y + 1.10 + 0.10 * np.sin(a), z + 0.03) for a in np.linspace(0, 2 * PI, 12, endpoint=False)], 0.016, 5, METAL, True)
        h.box(0xF7F0E0, x, y + 0.44, z - 0.02, 0.032, 0.94, 0.03, TIMBER, bevel=0.004, step=1)
        for dy in (0.30, 0.60):
            h.box(0xF7F0E0, x, y + dy, z - 0.02, w, 0.028, 0.03, TIMBER, bevel=0.004, step=1)
        h.lamp(x, y + 0.5, z + 0.3, 0.7)
        h.box(0x3B4656, x, y + 0.01, z + 0.15, 0.82, 0.03, 0.22, PAINT)
        for i in range(9):
            h.tube(0x3B4656, [(x - 0.38 + i * 0.095, y + 0.02, z + 0.25), (x - 0.38 + i * 0.095, y + 0.20, z + 0.25)], 0.008, 4)
        h.tube(0x3B4656, [(x - 0.40, y + 0.20, z + 0.25), (x + 0.40, y + 0.20, z + 0.25)], 0.013, 5)
        bush(h, x, y + 0.13, z + 0.16, 0.36, 0.09, 0.09, 0x6B9150, 34, 0.08)
        flowers(h, x, y + 0.21, z + 0.20, 0.66, 0.14, 0xE98A5A, 14)
    # Round turret on the corner, with a witch's hat.
    tx, tz, r = 2.28, 0.02, 0.80
    h.turned(lime, [(0.001, 3.36), (0.09, 3.38), (0.13, 3.43), (0.20, 3.46), (0.34, 3.50), (0.52, 3.56), (0.66, 3.62), (0.80, 3.67), (0.88, 3.72), (0.88, 3.80), (r, 3.83), (r, 4.06), (0.84, 4.08), (0.84, 4.13), (r, 4.15), (r, 4.98), (0.86, 5.02), (0.92, 5.10), (0.98, 5.13), (0.98, 5.19), (0.5, 5.2)], (tx, 0, tz), 36, STONE)
    for k, a in enumerate((-0.86, 0.0, 0.86)):
        with h.at(0, a, 0, (tx + np.sin(a) * (r - 0.045), 0, tz + np.cos(a) * (r - 0.045))):
            w = 0.40
            head = [(w / 2, 4.20), (w / 2, 4.72), *arc(0, 4.72, w / 2, 0, PI, 10)[1:-1], (-w / 2, 4.72), (-w / 2, 4.20)]
            h.pane(head, 0.060, True)
            h.sweep(lime, [(-0.01, 0), (-0.01, 0.09), (0.07, 0.10), (0.07, 0)], [(px, py, 0.0) for px, py in head], [(1, 0, 0)] * 2 + [(np.cos(b), np.sin(b), 0) for b in np.linspace(0, PI, 11)[1:-1]] + [(-1, 0, 0)] * 2, [(0, 0, 1)] * len(head))
            h.box(0xF7F0E0, 0, 4.55, 0.075, 0.026, 0.72, 0.025, TIMBER, bevel=0.004, step=1)
            for y in (4.42, 4.64):
                h.box(0xF7F0E0, 0, y, 0.075, w, 0.022, 0.025, TIMBER, bevel=0.004, step=1)
            h.box(lime, 0, 4.17, 0.08, 0.56, 0.05, 0.13, STONE)
            h.lamp(0, 4.5, 0.3, 0.45)
    cone = lambda v: 1.06 * (1 - v) ** 1.18 + 0.02
    hat = lambda u, v: np.stack([tx + np.sin((np.asarray(u) - 0.5) * 2 * PI) * cone(np.asarray(v)), 5.14 + 1.22 * np.asarray(v) ** 0.93, tz + np.cos((np.asarray(u) - 0.5) * 2 * PI) * cone(np.asarray(v))], 1)
    colors = slate
    for j in range(13):
        v0, v1 = j / 13, (j + 1) / 13
        n = max(7, int(2 * PI * cone(v0) / 0.165))
        ring = lambda u, v, v0=v0, v1=v1: hat(u, v0 + (v1 - v0) * np.asarray(v))
        band = House('band', int(h.rng.integers(1e6)))
        band.tiles(lambda u, v, g=ring: g(u, np.minimum(np.asarray(v) * 1.0, 1.35)), n, 1, colors, 'scale', 0.024, 1.35, spread=0.12)
        for part in band.parts:
            h.parts.append(part)
    h.grid([[hat([u], [v])[0] * 1.0 - (0, 0.03, 0) for u in np.linspace(0, 1, 25)] for v in np.linspace(0, 1, 9)], 0x4F5E76, TILE)
    h.turned(gold, [(0.07, 0), (0.09, 0.04), (0.04, 0.09), (0.08, 0.17), (0.04, 0.25), (0.015, 0.30), (0.010, 0.52), (0.001, 0.54)], (tx, 6.30, tz), 12, METAL)
    # A wheatsheaf weathervane.
    for s in (-1, 1):
        leaf(h, (tx, 6.66, tz), (s, 0.55, 0), 0.16, 0.05, 0.02, gold, 4)
        leaf(h, (tx, 6.60, tz), (s, 0.35, 0), 0.18, 0.05, 0.02, gold, 4)
    chimney(h, 0xC88A66, -2.45, -1.2, 5.0, 5.92, 0.78, 0.46, 3, lime)
    # Shop: panelled posts carrying carved brackets.
    board(h, 0x22395C, 3.17, 0.42, lime)
    for s in (-1, 1):
        x = s * 3.10
        h.box(0xE3B34A, x, 1.62, 0.10, 0.27, 2.5, 0.18, PAINT, bevel=0.02)
        h.box(0xF2CE74, x, 1.72, 0.195, 0.15, 1.75, 0.02, PAINT, bevel=0.008)
        h.box(0xB98A33, x, 0.44, 0.12, 0.33, 0.48, 0.26, PAINT, bevel=0.025)
        h.turned(0xF2CE74, [(0.001, 0), (0.05, 0.01), (0.06, 0.03), (0.001, 0.06)], (x, 2.62, 0.20), 10, PAINT)
        console(h, 0xF2CE74, x, 2.72, 0.22, 0.56, 0.34)
    def window(s):
        h.sash(0, 1.85, 0.92, 1.3, 0.0, 0x7088A0, columns=2, rows=3, sill=lime, glow=0.6)
        h.sweep(lime, [(0, -0.05), (0.04, -0.03), (0.10, 0.03), (0.10, 0.08), (0, 0.10)], [(-0.62, 2.66, 0), (-0.62, 2.66, 0.05), (0.62, 2.66, 0.05), (0.62, 2.66, 0)], [(-1, 0, 0), (-1, 0, 1), (1, 0, 1), (1, 0, 0)])
    sides(h, window)
    for x in (-2.2, -0.8, 0.6, 2.2):
        h.lamp(x, 2.1, 0.55, 0.6)
    h.lamp(3.13, 2.62, 0.42, 1.0)
    h.lamp(2.6, 3.0, 0.9, 0.5)


# ---- 8. B-Side Records: a picture house from 1934 ------------------------
def records(h):
    plum, cream, teal, night, chrome, rosy = 0x6E5A8C, 0xF1E2C8, 0x4E9A9C, 0x35335C, 0xC9CBD6, 0xD97F8E
    wing = 4.92
    h.wall(plum, -3.2, 3.2, 3.42, wing, 0.02, STUCCO, 0.2)
    h.flank(plum, 0.2, wing, STUCCO)
    # Glazed tiles on the wings.
    for s in (-1, 1):
        for j in range(5):
            for i in range(3):
                h.box(rgb(plum) * (0.92 + 0.22 * h.rng.random()), s * (1.62 + i * 0.36), 3.66 + j * 0.262, 0.045, 0.345, 0.248, 0.05, STONE, bevel=0.012, step=1)
        # Streamlined corner drums, ribbed like a radiogram.
        cx = s * 2.86
        h.turned(cream, [(0.44, 3.46), (0.46, 3.50), (0.40, 3.54), (0.40, 4.98), (0.46, 5.02), (0.46, 5.10), (0.36, 5.14), (0.36, 5.24), (0.26, 5.27), (0.26, 5.36), (0.001, 5.42)], (cx, 0, -0.02), 26, PAINT)
        for y in (3.72, 3.84, 3.96, 4.62, 4.74, 4.86):
            h.turned(teal, [(0.40, -0.028), (0.425, -0.018), (0.425, 0.018), (0.40, 0.028)], (cx, y, -0.02), 26, PAINT)
        h.turned(0xFFC878, [(0.402, 4.08), (0.402, 4.52)], (cx, 0, -0.02), 26, LIT)
        for a in np.linspace(-1.4, 1.4, 9):
            h.tube(night, [(cx + 0.408 * np.sin(a), 4.05, -0.02 + 0.408 * np.cos(a)), (cx + 0.408 * np.sin(a), 4.55, -0.02 + 0.408 * np.cos(a))], 0.014, 5)
        h.tube(night, [(cx + 0.41 * np.sin(a), 4.30, -0.02 + 0.41 * np.cos(a)) for a in np.linspace(-1.5, 1.5, 14)], 0.012, 5)
        h.lamp(cx, 4.3, 0.75, 0.7)
        h.cornice(cream, wing, [(0, -0.05), (0.05, -0.04), (0.05, 0.03), (0.02, 0.05), (0, 0.10)]) if s > 0 else None
    # The stepped tower.
    steps = [(1.42, 3.50, 5.05, 0.20), (1.12, 3.50, 5.52, 0.26), (0.80, 3.50, 5.92, 0.31)]
    for i, (w, y0, y1, z) in enumerate(steps):
        h.box((plum, 0x7C689C, cream)[i], 0, (y0 + y1) / 2, z / 2 - 0.15, w * 2, y1 - y0, z + 0.3, STUCCO if i < 2 else PAINT, bevel=0.05, step=0.22)
        h.box(cream, 0, y1 + 0.02, z / 2 - 0.15, w * 2 + 0.08, 0.06, z + 0.38, PAINT, bevel=0.02)
        h.box(teal, 0, y1 - 0.06, z / 2 - 0.148, w * 2 + 0.03, 0.03, z + 0.33, PAINT, bevel=0.008)
    # Fins that run up past the roof like organ pipes.
    for s in (-1, 1):
        for i, (x, y1, z) in enumerate(((1.27, 5.24, 0.22), (0.96, 5.70, 0.28))):
            h.tube(cream, [(s * x, 3.55, z), (s * x, y1, z)], 0.085, 12, PAINT)
            h.turned(cream, [(0.085, 0), (0.07, 0.06), (0.001, 0.10)], (s * x, y1, z), 12, PAINT)
            for k in (-1, 1):
                h.tube(chrome, [(s * x + k * 0.105, 3.55, z), (s * x + k * 0.105, y1 - 0.05, z)], 0.012, 5, METAL)
    for i, x in enumerate((-0.6, -0.3, 0.0, 0.3, 0.6)):
        top = 6.02 + (0.30 - abs(x) * 0.42)
        if abs(x) > 0.05:
            h.tube(rosy, [(x, 5.78, 0.34), (x, top, 0.34)], 0.040, 9, PAINT)
        h.turned(rosy, [(0.040, 0), (0.03, 0.03), (0.001, 0.05)], (x, top, 0.34), 9, PAINT)
        h.tube(rosy, [(x, 5.86, 0.10), (x, top, 0.10)], 0.040, 9, PAINT)
    h.tube(rosy, [(0, 5.90, 0.34), (0, 6.32, 0.34)], 0.050, 10, PAINT)
    # Sunburst round the record.
    cy = 5.22
    for i in range(16):
        a = i * PI / 8
        r1 = 0.735
        p, q = np.array([np.cos(a - 0.10), np.sin(a - 0.10)]), np.array([np.cos(a + 0.10), np.sin(a + 0.10)])
        if abs(np.cos(a) * r1) < 0.78:
            h.slab(teal if i % 2 else rosy, [(*(p * 0.60 + (0, cy)),), (*(p * r1 + (0, cy)),), (*(q * r1 + (0, cy)),), (*(q * 0.60 + (0, cy)),)], 0.31, 0.335, PAINT)
    # A panel behind the neon.
    h.box(night, 0, 4.06, 0.30, 2.62, 1.02, 0.12, PAINT, bevel=0.05)
    h.sweep(chrome, [(0, 0), (0, 0.05), (0.04, 0.05), (0.04, 0)], [(1.31, 3.55, 0.34), (1.31, 4.57, 0.34), (-1.31, 4.57, 0.34), (-1.31, 3.55, 0.34)], [(1, -1, 0), (1, 1, 0), (-1, 1, 0), (-1, -1, 0)], [(0, 0, 1)] * 4, METAL, closed=True)
    # Canopy with rounded ends.
    plan = [(3.38, 0.0), *[(3.05 + 0.33 * np.cos(a), 0.22 + 0.33 * np.sin(a)) for a in np.linspace(0, HALF, 7)], *[(-3.05 - 0.33 * np.sin(a), 0.22 + 0.33 * np.cos(a)) for a in np.linspace(0, HALF, 7)], (-3.38, 0.0)]
    outs = []
    for i in range(len(plan)):
        a, b = np.array(plan[max(0, i - 1)]), np.array(plan[min(len(plan) - 1, i + 1)])
        t = unit(b - a)
        outs.append((t[1], 0, -t[0]))
    h.sweep(night, [(-0.6, -0.36), (0.0, -0.36), (0.0, 0.30), (-0.6, 0.30)], [(x, 3.18, z - 0.10) for x, z in plan], outs, kind=PAINT, step=0.3)
    for y in (2.84, 3.50):
        h.sweep(0xD8B25E, [(0, -0.03), (0.05, -0.03), (0.06, 0.0), (0.05, 0.03), (0, 0.03)], [(x, y, z - 0.10) for x, z in plan], outs, kind=METAL, step=0.4)
    # Chrome-banded posts.
    for s in (-1, 1):
        x = s * 3.08
        h.turned(0x4B4C88, [(0.15, y) for y in (0.25, 1.0, 1.8, 2.82)], (x, 0, 0.10), 18, PAINT)
        h.turned(night, [(0.19, 0.2), (0.19, 0.55), (0.15, 0.60)], (x, 0, 0.10), 18, PAINT)
        for y in (0.72, 0.80, 0.88, 2.50, 2.58, 2.66):
            h.turned(chrome, [(0.15, -0.018), (0.168, 0), (0.15, 0.018)], (x, y, 0.10), 18, METAL)
    def window(s):
        for i in range(3):
            h.box(cream, 0, 1.40 + i * 0.44 + 0.22, 0.02, 1.16, 0.05, 0.09, PAINT)
        ring = arc(0, 1.95, 0.46, 0, 2 * PI, 28)[:-1]
        h.pane(ring, 0.05)
        h.sweep(cream, [(-0.02, 0), (-0.02, 0.12), (0.08, 0.13), (0.11, 0)], [(x, y, 0) for x, y in ring], [(np.cos(a), np.sin(a), 0) for a in np.linspace(0, 2 * PI, 28, endpoint=False)], [(0, 0, 1)] * 28, PAINT, closed=True)
        h.box(night, 0, 1.95, 0.07, 0.92, 0.024, 0.03, PAINT, bevel=0.004, step=1)
        h.box(night, 0, 1.95, 0.07, 0.024, 0.92, 0.03, PAINT, bevel=0.004, step=1)
        for y in (3.3, 3.45, 3.6):
            h.box(teal, 0, y, 0.02, 2.2, 0.05, 0.06, PAINT)
        h.lamp(0, 1.95, 0.3, 0.6)
    sides(h, window)
    for x in np.linspace(-2.8, 2.8, 7):
        h.lamp(x, 3.55, 0.62, 0.55)
        h.lamp(x, 2.80, 0.45, 0.35)
    h.lamp(0, 4.2, 0.85, 0.7)


HOUSES = {f.__name__: f for f in (mori, barber, florist, ramen, espresso, bookshop, bakery, records)}


def whole(h):
    """Only the palazzo has plaster worn down to the brick."""
    for part in h.parts:
        part['seed'] = np.minimum(part['seed'], 0.88)


def pack(folder, path):
    """Whole numbers, stored as differences by column, which gzip likes far better than floats."""
    index, chunks, size = [], [], 0
    def push(a):
        nonlocal size
        raw = a.tobytes()
        raw += b'\0' * (-len(raw) % 4)
        chunks.append(raw)
        size += len(raw)
        return size - len(raw)
    def delta(a, kind):
        a = a.astype(np.int64)
        d = np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), np.int64))
        d = (d + 32768) % 65536 - 32768
        z = ((d << 1) ^ (d >> 63)).astype(np.uint16)
        # Low bytes, then high bytes, column by column.
        return np.concatenate([(z & 255).T.astype(np.uint8).ravel(), (z >> 8).T.astype(np.uint8).ravel()]) if kind == 16 else z.astype(np.uint8).T.ravel()
    for name in HOUSES:
        m = dict(np.load(f'{folder}/{name}.npz'))
        kind = m['kind']
        nor = np.clip(np.round(m['nor'] * 127), -127, 127)
        look = np.stack([kind, np.round(m['ao'] * 255), np.round(np.clip(m['warm'] / 1.6, 0, 1) * 255), np.round((m['seed'] % 1.0001) * 255)], 1)
        clear = kind[m['tri'][:, 0]] == GLASS
        tri = np.concatenate([m['tri'][~clear], m['tri'][clear]])
        n = len(kind)
        entry = dict(name=name, points=n, solid=int((~clear).sum() * 3), corners=int(len(tri) * 3))
        entry['pos'] = push(delta(np.round(m['pos'] * 3000), 16))
        entry['tone'] = push(np.round(np.clip(m['tone'], 0, 1) * 255).astype(np.uint8).T.ravel())
        entry['nor'] = push(nor.astype(np.int8).T.ravel())
        entry['look'] = push(look.astype(np.uint8).T.ravel())
        entry['uv'] = push(delta(np.round(np.clip(m['uv'], -60, 60) * 500), 16))
        flat = tri.reshape(-1, 1).astype(np.int64)
        d = np.diff(flat, axis=0, prepend=0)
        z = (d << 1) ^ (d >> 63)
        entry['tri'] = push(np.concatenate([((z >> s) & 255).astype(np.uint8).ravel() for s in (0, 8, 16)]))
        index.append(entry)
    head = json.dumps(index).encode()
    head += b' ' * (-len(head) % 4)
    raw = struct.pack('<I', len(head)) + head + b''.join(chunks)
    with open(path, 'wb') as f:
        f.write(gzip.compress(raw, 9, mtime=0))
    print('PACKED', path, os.path.getsize(path) // 1024, 'KB', sum(e['points'] for e in index), 'points', sum(e['corners'] for e in index) // 3, 'triangles')


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = root + '/public/models/houses.bin.gz'

    def build(names, folder):
        for name in names or HOUSES:
            h = House(name, sum(map(ord, name)))
            HOUSES[name](h)
            if name != 'espresso':
                whole(h)
            m = h.finish()
            np.savez(f'{folder}/{name}.npz', **m)
            print('BUILT', name, len(m['pos']), 'points', len(m['tri']), 'triangles')

    if '--pack' in args:
        pack(args[args.index('--pack') + 1], out)
    elif '--part' in args:
        at = args.index('--part')
        build(args[:at], args[at + 1])
    else:
        with tempfile.TemporaryDirectory() as folder:
            build([], folder)
            pack(folder, out)
