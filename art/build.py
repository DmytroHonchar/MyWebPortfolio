"""Building blocks for the street's houses: bevelled timber, mouldings, tiles, arches and a light baker.

Axes match the website: x along the front, y up, z towards the street. Metres.
"""
import numpy as np

F = np.float32
PAINT, BRICK, TIMBER, STUCCO, TILE, STONE, THATCH, METAL, LIT, DIM, LEAF, BOARDS, GREENS = range(13)
PI = np.pi


def rgb(h):
    return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], F) / 255


def unit(a):
    a = np.asarray(a, F)
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def turn(rx=0, ry=0, rz=0, at=(0, 0, 0), scale=1):
    """A transform that turns about z, then x, then y, and moves."""
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    m = np.eye(4)
    m[:3, :3] = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    m[:3, :3] *= scale
    m[:3, 3] = at
    return m


class House:
    def __init__(self, name, seed=1):
        self.name = name
        self.rng = np.random.default_rng(seed)
        self.parts, self.lamps, self.stack = [], [], [np.eye(4)]
        self.warp = None

    # ---- placing ------------------------------------------------------
    def at(self, *a, **k):
        house = self

        class Place:
            def __enter__(self):
                house.stack.append(house.stack[-1] @ turn(*a, **k))

            def __exit__(self, *_):
                house.stack.pop()
        return Place()

    def add(self, pos, nor, tri, color, kind=PAINT, uv=None, seed=None):
        pos, nor = np.asarray(pos, F).reshape(-1, 3), np.asarray(nor, F).reshape(-1, 3)
        tri = np.asarray(tri, np.int32).reshape(-1, 3)
        flat = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
        keep = np.linalg.norm(flat, axis=1) > 1e-10
        wrong = (flat * nor[tri].mean(1)).sum(1) < 0
        tri = tri.copy()
        tri[wrong] = tri[wrong][:, ::-1]
        tri = tri[keep]
        m = self.stack[-1]
        n = len(pos)
        if uv is None:
            uv = np.stack([pos[:, 0] + pos[:, 2], pos[:, 1]], 1)
        tone = rgb(color) if np.isscalar(color) else np.asarray(color, F)
        tone = np.broadcast_to(tone, (n, 3)).copy()
        seed = self.rng.random() if seed is None else seed
        self.parts.append(dict(pos=(pos @ m[:3, :3].T + m[:3, 3]).astype(F), nor=unit(nor @ m[:3, :3].T), tri=tri, tone=tone,
                               kind=np.full(n, kind, np.uint8), uv=np.asarray(uv, F), seed=np.broadcast_to(np.asarray(seed, F), (n,)).copy()))

    def lamp(self, x, y, z, power=1.0):
        p = self.stack[-1] @ np.array([x, y, z, 1])
        self.lamps.append((*p[:3], power))

    # ---- solids -------------------------------------------------------
    def box(self, color, x, y, z, w, h, d, kind=PAINT, rx=0, ry=0, rz=0, bevel=0.012, step=0.55):
        half = np.array([w, h, d], float) / 2
        bevel = min(bevel, half.min() * 0.6)
        n = [max(1, int(np.ceil(2 * s / step))) for s in half]
        long = int(np.argmax(half))
        pos, nor, uv, tri, where = [], [], [], [], {}
        shift = self.rng.uniform(0, 40, 2)
        for i in range(3):
            j, k = (i + 1) % 3, (i + 2) % 3
            for s in (-1, 1):
                start = len(pos)
                for a in range(n[j] + 1):
                    for b in range(n[k] + 1):
                        p = np.zeros(3)
                        p[i] = s * half[i]
                        p[j] = (half[j] - bevel) * (2 * a / n[j] - 1)
                        p[k] = (half[k] - bevel) * (2 * b / n[k] - 1)
                        o = np.zeros(3)
                        o[i] = s
                        where[i, s, a, b] = len(pos)
                        pos.append(p)
                        nor.append(o)
                        g, c = (p[j], p[k]) if j == long else (p[k], p[j]) if k == long else (p[j], p[k])
                        uv.append((g + shift[0], c + shift[1] + i))
                stride = n[k] + 1
                for a in range(n[j]):
                    for b in range(n[k]):
                        q = start + a * stride + b
                        tri += [(q, q + 1, q + stride), (q + 1, q + stride + 1, q + stride)]

        def vert(i, s, coord):
            j, k = (i + 1) % 3, (i + 2) % 3
            return where[i, s, coord[j], coord[k]]
        for i in range(3):
            j, k = (i + 1) % 3, (i + 2) % 3
            for si in (-1, 1):
                for sj in (-1, 1):
                    line = []
                    for t in range(n[k] + 1):
                        c = [0, 0, 0]
                        c[k] = t
                        c[i], c[j] = (n[i] if si > 0 else 0), (n[j] if sj > 0 else 0)
                        line.append((vert(i, si, c), vert(j, sj, c)))
                    for t in range(n[k]):
                        (a, b), (c, e) = line[t], line[t + 1]
                        tri += [(a, b, c), (b, e, c)]
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    c = [n[0] if sx > 0 else 0, n[1] if sy > 0 else 0, n[2] if sz > 0 else 0]
                    tri.append((vert(0, sx, c), vert(1, sy, c), vert(2, sz, c)))
        with self.at(rx, ry, rz, (x, y, z)):
            self.add(pos, nor, tri, color, kind, uv)

    def beam(self, color, a, b, w, d, kind=TIMBER, roll=0.0, bevel=0.014, step=0.4):
        """A squared timber from a to b, w across the front and d deep."""
        a, b = np.array(a, float), np.array(b, float)
        t = b - a
        length = np.linalg.norm(t)
        t /= length
        side = np.cross(t, (0, 0, 1))
        side = side / np.linalg.norm(side) if np.linalg.norm(side) > 1e-3 else np.array([1.0, 0, 0])
        out = np.cross(side, t)
        m = np.eye(4)
        m[:3, :3] = np.stack([side, t, out], 1)
        m[:3, 3] = (a + b) / 2
        self.stack.append(self.stack[-1] @ m)
        self.box(color, 0, 0, 0, w, length, d, kind, 0, roll, 0, bevel, step)
        self.stack.pop()

    def grid(self, p, color, kind=PAINT, uv=None, flip=False, seed=None, tone=None, smooth=True):
        """A surface from a (rows, columns, 3) array of points."""
        p = np.asarray(p, F)
        a, b = p.shape[:2]
        du = np.gradient(p, axis=1)
        dv = np.gradient(p, axis=0)
        n = unit(np.cross(du, dv))
        if flip:
            n = -n
        q = np.arange(a * b).reshape(a, b)
        tri = np.concatenate([np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, :-1]], -1).reshape(-1, 3), np.stack([q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 3)])
        if uv is None:
            u = np.concatenate([np.zeros((a, 1)), np.cumsum(np.linalg.norm(np.diff(p, axis=1), axis=2), 1)], 1)
            v = np.concatenate([np.zeros((1, b)), np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=2), 0)], 0)
            uv = np.stack([u, v], -1)
        self.add(p.reshape(-1, 3), n.reshape(-1, 3), tri, color if tone is None else tone.reshape(-1, 3), kind, np.asarray(uv).reshape(-1, 2), seed)

    def wall(self, color, x0, x1, y0, top, z, kind=STUCCO, cell=0.24):
        """A wall facing the street. top is a height, or a function of x."""
        xs = np.linspace(x0, x1, max(2, int(abs(x1 - x0) / cell) + 1))
        tops = np.array([top(x) if callable(top) else top for x in xs])
        rows = max(2, int((tops.max() - y0) / cell) + 1)
        v = np.linspace(0, 1, rows)[:, None]
        ys = y0 + (tops[None] - y0) * v
        p = np.stack([np.broadcast_to(xs, ys.shape), ys, np.full(ys.shape, z)], -1)
        self.grid(p, color, kind, np.stack([p[..., 0] + 10, p[..., 1]], -1))

    def flank(self, color, y0, y1, kind=STUCCO, x=3.2, z0=-2.07, z1=0.06, cell=0.26, slope=None):
        for s in (-1, 1):
            zs = np.linspace(z0, z1, max(2, int((z1 - z0) / cell) + 1))
            tops = np.array([slope(z) if slope else y1 for z in zs])
            v = np.linspace(0, 1, max(2, int((tops.max() - y0) / cell) + 1))[:, None]
            ys = y0 + (tops[None] - y0) * v
            p = np.stack([np.full(ys.shape, s * x), ys, np.broadcast_to(zs, ys.shape)], -1)
            self.grid(p, color, kind, np.stack([p[..., 2] * -s + 20, p[..., 1]], -1), flip=s > 0)

    def turned(self, color, profile, at=(0, 0, 0), n=16, kind=PAINT, a0=0.0, a1=2 * PI, wave=None, tone=None):
        """Turned work. profile: (radius, height) from the bottom up."""
        a = np.linspace(a0, a1, n + 1)
        p = np.array([[(r * (1 + (wave(t, y) if wave else 0)) * np.sin(t), y, r * (1 + (wave(t, y) if wave else 0)) * np.cos(t)) for t in a] for r, y in profile], F)
        with self.at(at=at):
            self.grid(p + F(1e-6), color, kind, np.stack(np.broadcast_arrays(a[None] * max(r for r, _ in profile), np.array([y for _, y in profile])[:, None]), -1), tone=tone)

    def tube(self, color, points, r, sides=7, kind=PAINT, closed=False):
        pts = [np.array(p, float) for p in points]
        n = len(pts)
        pos, nor, uv, tri = [], [], [], []
        ref = np.array([0.13, 0.31, 0.94])
        walk = 0
        for i, p in enumerate(pts):
            a = pts[(i - 1) % n] if closed or i else p
            b = pts[(i + 1) % n] if closed or i < n - 1 else p
            t = unit(b - a)
            u = unit(np.cross(t, ref))
            w = np.cross(t, u)
            rr = r[i] if isinstance(r, (list, tuple, np.ndarray)) else r
            for j in range(sides):
                q = 2 * PI * j / sides
                o = u * np.cos(q) + w * np.sin(q)
                nor.append(o)
                pos.append(p + o * rr)
                uv.append((walk, j / sides * 0.3))
            walk += np.linalg.norm(b - a) / 2
        for i in range(n if closed else n - 1):
            for j in range(sides):
                a, b = i * sides + j, i * sides + (j + 1) % sides
                c, d = ((i + 1) % n) * sides + j, ((i + 1) % n) * sides + (j + 1) % sides
                tri += [(a, b, c), (b, d, c)]
        self.add(pos, nor, tri, color, kind, uv)

    def sweep(self, color, profile, path, outs, ups=None, kind=STONE, closed=False, step=0.5):
        """Run a moulding along a path. profile: (out, up) pairs, listed so that the visible side is on the left."""
        profile = [np.array(q, float) for q in profile]
        rows = []
        for i in range(len(profile) - 1):
            t = unit(profile[i + 1] - profile[i])
            n = np.array([t[1], -t[0]])
            rows += [(profile[i], n), (profile[i + 1], n)]
        # Soften joints between nearly parallel faces.
        for i in range(1, len(rows) - 1, 2):
            if rows[i][1] @ rows[i + 1][1] > 0.6:
                m = unit(rows[i][1] + rows[i + 1][1])
                rows[i], rows[i + 1] = (rows[i][0], m), (rows[i + 1][0], m)
        path = [np.array(p, float) for p in path]
        outs = [np.array(o, float) for o in outs]
        ups = [np.array(u, float) for u in ups] if ups is not None else [np.array([0, 1.0, 0])] * len(path)
        if closed:
            path, outs, ups = path + path[:1], outs + outs[:1], ups + ups[:1]
        P, O, U = [path[0]], [outs[0]], [ups[0]]
        for i in range(1, len(path)):
            k = max(1, int(np.linalg.norm(path[i] - path[i - 1]) / step))
            for j in range(1, k + 1):
                f = j / k
                P.append(path[i - 1] * (1 - f) + path[i] * f)
                O.append(outs[i - 1] * (1 - f) + outs[i] * f)
                U.append(ups[i - 1] * (1 - f) + ups[i] * f)
        walk = np.concatenate([[0], np.cumsum([np.linalg.norm(P[i + 1] - P[i]) for i in range(len(P) - 1)])])
        pos, nor, uv, tri = [], [], [], []
        m = len(rows)
        for i in range(len(P)):
            for (q, n) in rows:
                pos.append(P[i] + O[i] * q[0] + U[i] * q[1])
                nor.append(unit(unit(O[i]) * n[0] + U[i] * n[1]))
                uv.append((walk[i], q[0] + q[1]))
        for i in range(len(P) - 1):
            for j in range(0, m, 2):
                a, b = i * m + j, i * m + j + 1
                tri += [(a, b, a + m), (b, b + m, a + m)]
        self.add(pos, nor, tri, color, kind, uv)

    def cornice(self, color, y, profile, half=3.2, z=0.06, back=-2.07, kind=STONE):
        path = [(-half, y, back), (-half, y, z), (half, y, z), (half, y, back)]
        self.sweep(color, profile, path, [(-1, 0, 0), (-1, 0, 1), (1, 0, 1), (1, 0, 0)], kind=kind)

    def slab(self, color, outline, z0, z1, kind=STONE, holes=(), smooth=0.75):
        """An outline in the plane of the front, with thickness."""
        from mathutils import Vector
        from mathutils.geometry import tessellate_polygon
        loops = [outline, *holes]
        flat = [q for loop in loops for q in loop]
        tri = tessellate_polygon([[Vector((x, y, 0)) for x, y in loop] for loop in loops])
        pos = [(x, y, z1) for x, y in flat]
        self.add(pos, [(0, 0, 1)] * len(pos), tri, color, kind, [(x + 10, y) for x, y in flat])
        for which, loop in enumerate(loops):
            loop = [np.array(q, float) for q in loop]
            area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(loop, loop[1:] + loop[:1]))
            sign = (1 if area > 0 else -1) * (1 if which == 0 else -1)
            normal = []
            n = len(loop)
            for i in range(n):
                t = unit(loop[(i + 1) % n] - loop[i])
                normal.append(np.array([t[1], -t[0]]) * sign)
            pos, nor, tri, uv = [], [], [], []
            for i in range(n):
                a, b = loop[i], loop[(i + 1) % n]
                na = unit(normal[i] + normal[i - 1]) if normal[i] @ normal[i - 1] > smooth else normal[i]
                nb = unit(normal[i] + normal[(i + 1) % n]) if normal[i] @ normal[(i + 1) % n] > smooth else normal[i]
                k = len(pos)
                for q, m in ((a, na), (b, nb)):
                    pos += [(*q, z0), (*q, z1)]
                    nor += [(*m, 0)] * 2
                    uv += [(q[0] + q[1], z0), (q[0] + q[1], z1)]
                tri += [(k, k + 1, k + 2), (k + 1, k + 3, k + 2)]
            self.add(pos, nor, tri, color, kind, uv)

    def tiles(self, surface, nu, nv, colors, shape='scale', thick=0.028, lap=1.45, kind=TILE, jitter=0.5, skip=None, spread=0.14, gap=0.94):
        """Overlapping tiles on surface(u, v), v running from the eave to the ridge."""
        ends = {'scale': [(-0.5, 0.36), (-0.40, 0.13), (-0.2, 0.02), (0, 0), (0.2, 0.02), (0.40, 0.13), (0.5, 0.36)],
                'flat': [(-0.5, 0.0), (0.5, 0.0)], 'point': [(-0.5, 0.40), (0, 0), (0.5, 0.40)],
                'round': [(-0.5, 0.16), (-0.34, 0.03), (0.34, 0.03), (0.5, 0.16)]}[shape]
        colors = [rgb(c) for c in colors]
        pos, nor, uv, tri, tone, seeds = [], [], [], [], [], []
        e = 1e-3
        cells = [(i, j) for j in range(nv) for i in range(-1, nu + 1)]
        for i, j in cells:
            c = (i + 0.5 + (0.5 if j % 2 else 0)) / nu
            if c < -0.02 or c > 1.02:
                continue
            v0 = j / nv
            if skip is not None and skip(c, v0):
                continue
            f = self.rng.random(4)
            wide = gap / nu
            drop = (f[0] - 0.5) * 0.16 * jitter / nv
            lean = (f[1] - 0.5) * 0.10 * jitter
            us, vs, lift = [], [], []
            for s, t in ends:
                us.append(np.clip(c + s * wide, 0, 1))
                vs.append(v0 + t / nv + drop + lean * s / nv)
                lift.append(thick)
            for s in (0.5, -0.5):
                us.append(np.clip(c + s * wide, 0, 1))
                vs.append(min(1.0, v0 + lap / nv))
                lift.append(0.0)
            us, vs, lift = np.array(us), np.array(vs), np.array(lift)
            p = surface(us, vs)
            pu, pv = surface(np.array([c + e]), np.array([v0 + 0.5 / nv]))[0] - surface(np.array([c - e]), np.array([v0 + 0.5 / nv]))[0], surface(np.array([c]), np.array([v0 + 0.5 / nv + e]))[0] - surface(np.array([c]), np.array([v0 + 0.5 / nv - e]))[0]
            n = unit(np.cross(pu, pv))
            top = p + n * (lift + 0.012 * jitter * f[2])[:, None]
            k, m = len(pos), len(ends)
            shade = colors[int(f[3] * len(colors))] * (1 + (f[0] - 0.5) * 2 * spread)
            pos += list(top)
            tilt = unit(n - unit(pv) * 0.25)
            nor += [tilt] * m + [n] * 2
            size = np.linalg.norm(pv) / (2 * e) / nv
            uv += [(s * 0.2, t * size) for s, t in ends] + [(0.1, lap * size), (-0.1, lap * size)]
            tri += [(k, k + a, k + a + 1) for a in range(1, m + 1)]
            # The cut end.
            down = -unit(pv)
            pos += list(top[:m]) + list(p[:m] - n * 0.004)
            nor += [down] * (2 * m)
            uv += [(s * 0.2, -0.02) for s, t in ends] * 2
            tone += [shade] * (m + 2) + [shade * 0.72] * (2 * m)
            tri += [q for a in range(m - 1) for q in ((k + m + 2 + a, k + m + 3 + a, k + 2 * m + 2 + a), (k + m + 3 + a, k + 2 * m + 3 + a, k + 2 * m + 2 + a))]
            seeds += [f[3]] * (3 * m + 2)
        self.add(pos, nor, tri, np.array(tone, F), kind, uv, np.array(seeds, F))

    # ---- openings -----------------------------------------------------
    def pane(self, outline, z, lit=True, color=None, back=False):
        """Window glass. Lit panes glow, dark ones hold the evening sky."""
        from mathutils import Vector
        from mathutils.geometry import tessellate_polygon
        x = np.array([q[0] for q in outline], F)
        y = np.array([q[1] for q in outline], F)
        tri = tessellate_polygon([[Vector((a, b, 0)) for a, b in outline]])
        uv = np.stack([(x - x.min()) / np.ptp(x), (y - y.min()) / np.ptp(y)], 1)
        self.add(np.stack([x, y, np.full(len(x), z)], 1), [(0, 0, 1)] * len(x), tri, color or (0xFFC878 if lit else 0x4D6D86), LIT if lit else DIM, uv)

    def sash(self, x, y, w, h, z=0.06, frame=0xEEE4CF, lit=True, columns=2, rows=2, sill=None, bar=0.026, deep=0.09, glow=0.7, curtains=None):
        self.pane([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)], z + 0.012, lit)
        for s in (-1, 1):
            self.box(frame, x + s * (w / 2 + 0.02), y, z + deep / 2, 0.075, h + 0.11, deep, TIMBER)
            self.box(frame, x, y + s * (h / 2 + 0.02), z + deep / 2, w + 0.05, 0.075, deep * 0.98, TIMBER)
        for i in range(1, columns):
            self.box(frame, x - w / 2 + i * w / columns, y, z + 0.035, bar, h, 0.04, TIMBER, bevel=0.006, step=1)
        for i in range(1, rows):
            thick = bar * 1.8 if i * 2 == rows else bar
            self.box(frame, x, y - h / 2 + i * h / rows, z + 0.037, w, thick, 0.045, TIMBER, bevel=0.006, step=1)
        if sill is not None:
            self.box(sill, x, y - h / 2 - 0.075, z + 0.09, w + 0.26, 0.075, 0.2, STONE)
        if lit and glow:
            self.lamp(x, y, z + 0.22, glow)

    # ---- output -------------------------------------------------------
    def finish(self, rays=26, reach=1.3, grime=True):
        """Join the parts, then bake soft shade and lamplight into every point."""
        from mathutils import Vector
        from mathutils.bvhtree import BVHTree
        base, out = 0, {k: [] for k in ('pos', 'nor', 'tone', 'kind', 'uv', 'seed', 'tri')}
        for part in self.parts:
            for k in out:
                out[k].append(part[k] + base if k == 'tri' else part[k])
            base += len(part['pos'])
        m = {k: np.concatenate(a) for k, a in out.items()}
        if self.warp:
            m['pos'] = self.warp(m['pos']).astype(F)
            self.lamps = [(*self.warp(np.array([l[:3]], F))[0], l[3]) for l in self.lamps]
        pos, nor = m['pos'], m['nor']
        solid = m['kind'][m['tri'][:, 0]]
        tri = m['tri'][(solid != LEAF)]
        ground = np.array([(-9, 0.21, -6), (9, 0.21, -6), (9, 0.21, 6), (-9, 0.21, 6)], F)
        verts = np.concatenate([pos, ground])
        g = len(pos)
        tree = BVHTree.FromPolygons([Vector(p) for p in verts.tolist()], tri.tolist() + [(g, g + 1, g + 2), (g, g + 2, g + 3)])
        # Directions spread over a hemisphere, weighted to its pole.
        i = np.arange(rays) + 0.5
        r, a = np.sqrt(i / rays), i * 2.39996
        dirs = np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - i / rays)], 1)
        shade, warm = np.zeros(g, F), np.zeros(g, F)
        glows = np.isin(m['kind'], (LIT, DIM))
        cache = {}
        for q in range(g):
            if glows[q]:
                shade[q] = 1
                continue
            n = nor[q]
            key = (*np.round(pos[q], 3), *np.round(n, 1))
            if key in cache:
                shade[q], warm[q] = cache[key]
                continue
            t = np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0))
            t = t / np.linalg.norm(t)
            b = np.cross(n, t)
            o = Vector(pos[q] + n * 0.012)
            open_ = 0.0
            for d in dirs @ np.stack([t, b, n]):
                hit = tree.ray_cast(o, Vector(d), reach)[3]
                open_ += 1 if hit is None else min(1, hit / reach) ** 0.7 * 0.8
            w = 0.0
            for x, y, z, power in self.lamps:
                l = np.array([x, y, z]) - pos[q]
                d = np.linalg.norm(l)
                if d > 3.2 or power <= 0:
                    continue
                face = (l @ n / max(d, 1e-5) + 0.25) / 1.25
                if face <= 0:
                    continue
                hit = tree.ray_cast(o, Vector(l / d), max(0.01, d - 0.05))[3] if d > 0.12 else None
                w += power * face * (0.25 if hit is not None else 1) * 0.42 / (0.22 + d * d) * (1 - d / 3.2)
            shade[q], warm[q] = cache[key] = open_ / rays, min(w, 1.6)
        m['ao'], m['warm'] = shade, warm
        return m


def arc(cx, cy, r, a0, a1, n, ry=None):
    a = np.linspace(a0, a1, n + 1)
    return [(cx + r * np.cos(t), cy + (ry or r) * np.sin(t)) for t in a]


def ogee(x, y, w, h, n=8):
    """A Venetian arch: round shoulders that turn up to a point. Listed from the right foot to the left."""
    side = []
    for t in np.linspace(0, 1, n + 1):
        # Round out, then sweep in to the tip.
        if t < 0.62:
            a = t / 0.62 * 1.25
            side.append((np.cos(a) * w / 2, np.sin(a) * h * 0.62))
        else:
            k = (t - 0.62) / 0.38
            x0, y0 = np.cos(1.25) * w / 2, np.sin(1.25) * h * 0.62
            side.append((x0 * (1 - k) ** 1.7, y0 + (h - y0) * k ** 1.25))
    right = [(x + a, y + b) for a, b in side]
    return right + [(2 * x - a, b) for a, b in right[-2::-1]]
