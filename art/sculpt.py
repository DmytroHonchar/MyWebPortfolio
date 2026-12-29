"""Sculpting tools for the shop people: smooth blended shapes turned into meshes."""
import bpy
import numpy as np
import openvdb

F = np.float32


def v(*a):
    return np.array(a, dtype=F)


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ball(p, c, r):
    return np.linalg.norm(p - v(*c), axis=1) - r


def egg(p, c, r, turn=0.0):
    q = p - v(*c)
    if turn:
        # Tilt around x: positive leans the top forward.
        s, k = np.sin(turn), np.cos(turn)
        q = np.stack([q[:, 0], q[:, 1] * k + q[:, 2] * s, -q[:, 1] * s + q[:, 2] * k], 1)
    r = v(*r)
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / (r * r), axis=1) + 1e-9
    return k0 * (k0 - 1) / k1


def limb(p, a, b, r1, r2):
    a, b = v(*a), v(*b)
    ab = b - a
    t = np.clip((p - a) @ ab / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (r1 + (r2 - r1) * t)


def chain(p, points, radii, k=0.0):
    d = None
    for i in range(len(points) - 1):
        e = limb(p, points[i], points[i + 1], radii[i], radii[i + 1])
        d = e if d is None else smin(d, e, k)
    return d


def slab(p, c, half, r):
    q = np.abs(p - v(*c)) - (v(*half) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def mirror(p):
    """Fold both sides onto +x."""
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


def bumps(p, f, seed=0.0):
    a, b, c = p[:, 0] * f, p[:, 1] * f, p[:, 2] * f
    return (
        np.sin(a * 1.3 + 1.7 * np.sin(b * 0.9 + seed) + seed) * np.sin(b * 1.1 + 1.3 * np.sin(c * 1.2 + seed))
        * np.sin(c * 1.2 + 1.1 * np.sin(a * 0.8 - seed) + 1)
    )


def gradient(f, p, e=0.0012):
    out = np.empty_like(p)
    for i in range(3):
        d = np.zeros(3, F)
        d[i] = e
        out[:, i] = f(p + d) - f(p - d)
    return out / (np.linalg.norm(out, axis=1, keepdims=True) + 1e-9)


def decimate(points, faces, target):
    count = sum(len(f) - 2 for f in faces)
    if count <= target:
        return points, triangles(faces)
    mesh = bpy.data.meshes.new('work')
    mesh.from_pydata(points.tolist(), [], faces)
    obj = bpy.data.objects.new('work', mesh)
    bpy.context.scene.collection.objects.link(obj)
    mod = obj.modifiers.new('less', 'DECIMATE')
    mod.ratio = target / count
    mod.use_collapse_triangulate = True
    done = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    co = np.empty(len(done.vertices) * 3, F)
    done.vertices.foreach_get('co', co)
    done.calc_loop_triangles()
    tri = np.empty(len(done.loop_triangles) * 3, np.int32)
    done.loop_triangles.foreach_get('vertices', tri)
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    return co.reshape(-1, 3), tri.reshape(-1, 3)


def triangles(faces):
    out = []
    for f in faces:
        out += [(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)]
    return np.array(out, np.int32)


DETAIL = 0.55  # share of the triangle counts written beside each part


def refine(f, pts, tri, bend, reach=0.050, gap=0.021):
    """Split long edges near a joint, where bend(p) is 0, so there is something to bend."""
    for _ in range(4):
        u = bend(pts)
        edges = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), axis=1), axis=0)
        a, b = u[edges[:, 0]], u[edges[:, 1]]
        near = (np.minimum(a, b) < reach) & (np.maximum(a, b) > -reach)
        edges = edges[near & (np.abs(a - b) > gap)]
        if not len(edges):
            break
        middle = (pts[edges[:, 0]] + pts[edges[:, 1]]) / 2
        for _ in range(2):
            middle = middle - np.clip(f(middle), -0.006, 0.006)[:, None] * gradient(f, middle)
        new = {(int(i), int(j)): len(pts) + k for k, (i, j) in enumerate(edges)}
        pts = np.concatenate([pts, middle.astype(F)])
        out = []
        for t in tri.tolist():
            m = [new.get((min(t[i], t[(i + 1) % 3]), max(t[i], t[(i + 1) % 3]))) for i in range(3)]
            count = sum(x is not None for x in m)
            if count == 0:
                out.append(t)
            elif count == 3:
                out += [[t[0], m[0], m[2]], [m[0], t[1], m[1]], [m[2], m[1], t[2]], m]
            else:
                # Turn the corner so the first split edge leads.
                i = next(i for i in range(3) if m[i] is not None and m[(i + 2) % 3] is None)
                (a, b, c), (p, q) = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]], (m[i], m[(i + 1) % 3])
                out += [[a, p, c], [p, b, c]] if q is None else [[a, p, c], [p, q, c], [p, b, q]]
        tri = np.array(out)
    return pts, tri


def surface(f, lo, hi, h, target, hidden=None, bend=None):
    """Mesh the zero level of f inside a box. Parts under `hidden` are dropped."""
    lo, hi = v(*lo), v(*hi)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    axes = [lo[i] + h * np.arange(n[i], dtype=F) for i in range(3)]
    d = np.empty(tuple(n), F)
    yz = np.stack(np.meshgrid(axes[1], axes[2], indexing='ij'), -1).reshape(-1, 2)
    block = max(1, 160000 // len(yz))
    for i in range(0, n[0], block):
        xs = axes[0][i : i + block]
        p = np.empty((len(xs) * len(yz), 3), F)
        p[:, 0] = np.repeat(xs, len(yz))
        p[:, 1:] = np.tile(yz, (len(xs), 1))
        d[i : i + block] = f(p).reshape(len(xs), n[1], n[2])
    # Close anything that touches the box.
    for axis in range(3):
        for end in (0, -1):
            s = [slice(None)] * 3
            s[axis] = end
            d[tuple(s)] = np.maximum(d[tuple(s)], h * 0.5)
    grid = openvdb.FloatGrid(1.0)
    grid.copyFromArray(d)
    pts, tris, quads = grid.convertToPolygons(0.0, 0.0)
    pts = pts.astype(F) * h + lo
    faces = [list(map(int, t)) for t in tris] + [list(map(int, q)) for q in quads]
    if not faces:
        raise ValueError('empty part')
    if hidden is not None:
        buried = hidden(pts) < -0.004
        faces = [q for q in faces if not all(buried[i] for i in q)]
    pts, tri = decimate(pts, faces, int(target * DETAIL))
    if bend is not None:
        pts, tri = refine(f, pts, np.asarray(tri).reshape(-1, 3), bend)
    used, tri = np.unique(tri, return_inverse=True)
    pts, tri = pts[used], tri.reshape(-1, 3)
    normal = gradient(f, pts)
    a, b, c = (pts[tri[:, i]] for i in range(3))
    flat = np.cross(b - a, c - a)
    wrong = (flat * normal[tri].mean(1)).sum(1) < 0
    tri[wrong] = tri[wrong][:, ::-1]
    return pts, normal, tri


def tube(points, r, sides=7, closed=False):
    points = [v(*p) for p in points]
    n = len(points)
    pos, nor, tri = [], [], []
    ref = v(0.13, 0.31, 0.94)
    for i, p in enumerate(points):
        a = points[(i - 1) % n] if closed or i else p
        b = points[(i + 1) % n] if closed or i < n - 1 else p
        t = (b - a) / np.linalg.norm(b - a)
        u = np.cross(t, ref)
        u /= np.linalg.norm(u)
        w = np.cross(t, u)
        rr = r[i] if isinstance(r, (list, tuple)) else r
        for j in range(sides):
            q = 2 * np.pi * j / sides
            o = u * np.cos(q) + w * np.sin(q)
            nor.append(o)
            pos.append(p + o * rr)
    for i in range(n if closed else n - 1):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            c, d = ((i + 1) % n) * sides + j, ((i + 1) % n) * sides + (j + 1) % sides
            tri += [(a, b, c), (b, d, c)]
    return outward(np.array(pos, F), np.array(nor, F), np.array(tri, np.int32))


def blob(c, r, rings=6, sides=10):
    pos, nor, tri = [], [], []
    for i in range(rings + 1):
        a = np.pi * i / rings
        for j in range(sides):
            q = 2 * np.pi * j / sides
            o = v(np.sin(a) * np.cos(q), np.cos(a), np.sin(a) * np.sin(q))
            pos.append(v(*c) + o * v(*r))
            m = o / v(*r)
            nor.append(m / np.linalg.norm(m))
    for i in range(rings):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            tri += [(a, b, a + sides), (b, b + sides, a + sides)]
    return outward(np.array(pos, F), np.array(nor, F), np.array(tri, np.int32))


def outward(pos, nor, tri):
    a, b, c = (pos[tri[:, i]] for i in range(3))
    flat = np.cross(b - a, c - a)
    wrong = (flat * nor[tri].mean(1)).sum(1) < 0
    tri[wrong] = tri[wrong][:, ::-1]
    return pos, nor, tri[np.linalg.norm(flat, axis=1) > 1e-12]
