"""Paints the tall evening clouds that drift behind the street.

  python3 art/sky.py      (needs numpy and Pillow)

Reads art/valley.webp and writes valley.webp (sky and hills) and clouds.webp to public/images/street.
The clouds repeat from side to side, so they can drift for ever.
"""
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rng = np.random.default_rng(11)
base = Image.open(f'{ROOT}/art/valley.webp').convert('RGB')
W, H = base.size
W2, H2 = W * 2, H * 2


def noise(cell, seed):
    r = np.random.default_rng(seed)
    grid = np.tile((r.random((H2 // cell + 3, W2 // cell)) * 255).astype(np.uint8), (1, 3))
    wide = Image.fromarray(grid).resize((W2 * 3, H2), Image.BICUBIC)
    return np.asarray(wide.crop((W2, 0, W2 * 2, H2)), np.float32) / 255 - 0.5


wx = noise(46, 1) * 26 + noise(17, 2) * 11 + noise(7, 3) * 5
wy = noise(46, 4) * 26 + noise(17, 5) * 11 + noise(7, 6) * 5
grain = noise(60, 7) * 0.5 + noise(22, 8) * 0.35 + noise(9, 9) * 0.25


def puffs(cx, base_y, width, height, lumps):
    """Balls heaped on a flat base, with smaller balls budding from the big ones."""
    big = []
    for i in range(lumps):
        t = rng.uniform(-1, 1)
        top = height * (1 - abs(t) ** 1.5) * rng.uniform(0.55, 1.0)
        r = width * rng.uniform(0.10, 0.17) * (1.1 - 0.45 * abs(t))
        for y in np.arange(0, max(top - r, 1), r * 0.85):
            shrink = 1 - 0.40 * y / height
            big.append((cx + t * width * 0.5 * (1 - 0.45 * y / height) + rng.normal(0, r * 0.25), base_y - y - r * 0.35, rng.normal(0, r * 0.5), r * shrink, None))
    out, layer = list(big), big
    for count, scale in ((8, 0.50), (5, 0.44)):
        buds = []
        for x, y, z, r, _ in layer:
            for _ in range(count):
                a, b = rng.uniform(0, 2 * np.pi), rng.uniform(-0.2, 1)
                n = np.array([np.cos(a) * np.sqrt(1 - b * b), np.sin(a) * np.sqrt(1 - b * b) * 0.9 - 0.15, b])
                buds.append((x + n[0] * r * 0.88, y + n[1] * r * 0.88, z + n[2] * r * 0.88, r * scale * rng.uniform(0.7, 1.2), n))
        out += buds
        layer = buds
    return out


def paint(rgb, alpha, cloud, base_y, haze, cx, wide):
    depth = np.full((H2, W2), -1e9, np.float32)
    nx, ny, nz = (np.zeros((H2, W2), np.float32) for _ in range(3))
    for x, y, z, r, parent in [(p[0] + side, *p[1:]) for side in (-W2, 0, W2) for p in cloud]:
        x0, x1 = int(max(0, x - r - 34)), int(min(W2, x + r + 34))
        y0, y1 = int(max(0, y - r - 34)), int(min(H2, y + r + 34))
        if x0 >= x1 or y0 >= y1:
            continue
        s = np.s_[y0:y1, x0:x1]
        gy, gx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dx, dy = (gx + wx[s] - x) / r, (gy + wy[s] - y) / r
        d = 1 - dx * dx - dy * dy
        up = np.sqrt(np.maximum(d, 0))
        hit = (d > 0) & (z + up * r > depth[s])
        px, py, pz = parent if parent is not None else (0, 0, 1)
        for field, own, big in ((nx, dx, px), (ny, dy, py), (nz, up, pz)):
            field[s] = np.where(hit, own * 0.50 + big * 0.30, field[s])
        depth[s] = np.where(hit, z + up * r, depth[s])
    mask = (depth > -1e8).astype(np.float32)
    rows = np.arange(H2, dtype=np.float32)[:, None]
    mask *= np.clip((base_y + 26 + wy - rows) / 60, 0, 1)
    # Low sun from the left: cream on the crowns, rose in the turn, blue in the folds.
    light = -0.60 * nx - 0.66 * ny + 0.30 * nz + grain * 0.30
    height = np.clip((base_y - rows) / (H2 * 0.34), 0, 1)
    # The whole heap turns away from the sun too, so it reads as one form.
    light += 0.34 * height - 0.10 - 0.34 * np.clip(((np.arange(W2)[None, :] + wx - cx + W2 / 2) % W2 - W2 / 2) / wide, -0.6, 0.6)
    tones = [np.array(c, np.float32) for c in ((92, 120, 184), (133, 152, 205), (196, 184, 214), (250, 214, 200), (255, 243, 222))]
    color = np.broadcast_to(tones[0], (H2, W2, 3)).copy()
    for edge, tone, soft in ((0.02, tones[1], 0.12), (0.26, tones[2], 0.09), (0.46, tones[3], 0.07), (0.66, tones[4], 0.07)):
        k = np.clip((light - edge) / soft + 0.5, 0, 1)[..., None]
        color = color * (1 - k) + tone * k
    # Far banks sink into the evening haze.
    foot = np.clip(1 - (base_y - rows) / (H2 * 0.16), 0, 1) * 0.55 + haze
    a = (mask * (1 - np.minimum(foot, 0.9)))[..., None]
    total = a + alpha * (1 - a)
    return np.where(total > 0, (color * a + rgb * alpha * (1 - a)) / np.maximum(total, 1e-4), rgb), total


# Take the painted moon out: the page draws its own.
sky = np.asarray(base, np.float32).copy()
x0, x1, y0, y1 = int(W * 0.835), int(W * 0.90), int(H * 0.07), int(H * 0.20)
t = np.linspace(0, 1, x1 - x0)[None, :, None]
sky[y0:y1, x0:x1] = sky[y0:y1, x0 - 6:x0 - 5] * (1 - t) + sky[y0:y1, x1 + 5:x1 + 6] * t
out = f'{ROOT}/public/images/street'
Image.fromarray(sky.astype(np.uint8)).save(f'{out}/valley.webp', quality=90, method=6)

# Empty parts keep a cloud colour, so soft edges don't pick up a dark rim.
clouds, alpha = np.full((H2, W2, 3), (214, 204, 220), np.float32), np.zeros((H2, W2, 1), np.float32)
for cx, foot, wide, high, lumps, haze in (
    (0.30, 0.61, 0.20, 0.17, 9, 0.42), (0.72, 0.61, 0.26, 0.15, 11, 0.42), (0.50, 0.615, 0.16, 0.11, 7, 0.46), (0.97, 0.61, 0.18, 0.17, 8, 0.40),
    (0.13, 0.60, 0.25, 0.54, 14, 0.06), (0.43, 0.595, 0.21, 0.42, 12, 0.10), (0.65, 0.60, 0.20, 0.53, 13, 0.05), (0.89, 0.595, 0.23, 0.47, 13, 0.06),
):
    clouds, alpha = paint(clouds, alpha, puffs(cx * W2, foot * H2, wide * W2, high * H2, lumps), foot * H2, haze, cx * W2, wide * W2)

image = Image.fromarray(np.clip(np.concatenate([clouds, alpha * 255], 2), 0, 255).astype(np.uint8), 'RGBA')
# Everything below the hills is hidden.
image = image.crop((0, 0, W2, int(H2 * 0.62))).resize((W, int(H * 0.62)), Image.LANCZOS)
image.save(f'{out}/clouds.webp', quality=84, method=6, exact=True)
print('SKY', *(f'{n} {os.path.getsize(f"{out}/{n}.webp") // 1024} KB' for n in ('valley', 'clouds')))
