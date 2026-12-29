"""Who works in, and visits, each shop."""
from sculpt import *  # noqa: F403


def barista(Person, name):
    p = Person(name, shoulders=0.148, chest=(0.128, 0.145, 0.092), waist=(0.108, 0.13, 0.083), hips=(0.146, 0.11, 0.108), bust=0.85,
               arm=0.84, leg=0.95, neck=0.038, skin=0xE9B48E, hair=0x231815, eyes=0x5A3420,
               jaw=0.80, face=0.99, cheek=1.08, nose=(0.45, 0.85), smile=0.55, eye=1.12, lid=0.58, tilt=0.12, lash=0.8, lips=1.05)
    p.top_layer(0x3D5874)
    p.base()
    p.brows(0.8)
    p.apron(0xD9C6A2, length=0.46)
    p.bottoms(0x2E2C30, wide=1.12, cuff=0.056)
    p.footwear(0x8A5A3A)
    cap = p.scalp(0.008, 0.150, 0.035, 0.012)
    knot = lambda q: ball(q, (0, 0.214, -0.090), 0.043) - 0.0035 * np.sin(np.arctan2(q[:, 0], q[:, 1] - 0.214) * 3 + q[:, 2] * 70)
    front = p.bangs([(-0.86, 0.112), (-0.5, 0.128), (-0.16, 0.126), (0.12, 0.13), (0.48, 0.126), (0.86, 0.11)], sweep=0.25)
    sides = [dict(a=s * 1.13, end=0.040, r=0.0165, flick=0.004) for s in (1, -1)]
    back = p.ring(1.50, 4.78, 13, 0.082, 5, 0.0205, flick=-0.012)
    hair = p.mop(sides + back, cap=lambda q: smin(cap(q), front(q), 0.002))
    p.hairdo(lambda q: smin(hair(q), knot(q), 0.004), 2600)
    p.add(tube([p.head_point(-0.066, 0.236, -0.100), p.head_point(0.066, 0.190, -0.082)], 0.0035, 6), 0xB5713C, 0, 0.3)
    return p


def barber(Person, name):
    p = Person(name, shoulders=0.188, chest=(0.172, 0.158, 0.118), waist=(0.140, 0.13, 0.104), hips=(0.148, 0.11, 0.112), arm=1.18, leg=1.04,
               skin=0xDFA07A, hair=0x2A1A14, size=1.04,
               neck=0.054, jaw=1.20, face=1.02, nose=(1.0, 1.10), smile=0.45, brow=1.3, eye=0.95, lid=0.50, long=0.004)
    p.top_layer(0xEFE7D6, hem=0.92)
    p.base()
    p.brows(1.35)
    p.collar(0xF4EDDD)
    vest = lambda q: np.maximum(np.maximum(np.maximum(q[:, 1] - 1.40, p.neck + 0.038 - np.sqrt(q[:, 0] ** 2 + (q[:, 2] + 0.012) ** 2)), 0.862 - q[:, 1] - 0.4 * np.clip(0.05 - np.abs(q[:, 0]), 0, 1)),
                                np.maximum(np.abs(q[:, 0]) - (p.shoulders - 0.034 + 0.12 * step(1.215, 1.13, q[:, 1])), np.where(q[:, 2] > 0.02, (q[:, 1] - 1.12) * 0.36 - np.abs(q[:, 0]) + 0.004, -1)))
    f = p.shell(vest, 0x3A3F4B, 0.019, target=2000, h=0.0065)
    p.tuck(f)
    p.buttons(0xC79A4B, (1.095, 1.045, 0.995, 0.945), 0, f)
    tie = lambda q: chain(mirror(q), [(0.004, 1.334, 0.074), (0.034, 1.338, 0.070)], [0.008, 0.019], 0.004)
    p.add(surface(tie, (-0.07, 1.31, 0.0), (0.07, 1.40, 0.11), 0.0045, 240), 0x9C3328, 11, 0.1, p.weigh)
    p.bottoms(0x2B2C33)
    p.footwear(0x3A2219)
    cap = p.scalp(0.008, 0.158, 0.05, 0.010)
    quiff = p.locks([([(x, 0.188 - 0.6 * abs(x) * 0.3, 0.058 - abs(x) * 0.35), (x * 1.12 + 0.004, 0.236 - abs(x) * 0.35, 0.050 - abs(x) * 0.3), (x * 1.10 + 0.010, 0.243 - abs(x) * 0.5, -0.005), (x * 0.95 + 0.006, 0.206 - abs(x) * 0.3, -0.078)], 0.0190)
                     for x in (-0.056, -0.034, -0.013, 0.008, 0.029, 0.048)], 0.0015)
    p.hairdo(lambda q: smin(cap(q), quiff(q), 0.006), 2200, gloss=0.3)
    p.moustache(0.027, 0.002, 0.0085, 0.012)
    p.beard(0.75, 0.0, line=0.062, target=700)
    return p


def client(Person, name):
    p = Person(name, sleeve='cape', skin=0xF0C09C, hair=0xA8552B, neck=0.042, eyes=0x5E8A66,
               jaw=0.92, chin=0.002, face=0.98, cheek=1.12, nose=(0.5, 0.95), smile=0.9, grin=0.85, ears=1.3, eye=1.14, gap=1.04, lid=0.64)
    # Sculpted already seated, under the barber's cape.
    from people import BONES
    def cape(q):
        m = mirror(q)
        d = limb(q, (0, 1.365, -0.01), (0, 1.25, -0.005), 0.050, 0.115)
        d = smin(d, limb(m, (0.03, 1.265, -0.01), (0.135, 1.205, 0.0), 0.080, 0.072), 0.07)
        d = smin(d, chain(m, [(0.150, 1.20, 0.0), (0.195, 1.02, 0.05), (0.165, 0.96, 0.30)], [0.074, 0.084, 0.088], 0.07), 0.11)
        d = smin(d, limb(q, (0, 1.20, 0.0), (0, 0.96, 0.12), 0.13, 0.20), 0.12)
        d = smin(d, chain(q, [(0, 0.95, 0.10), (0, 0.935, 0.40), (0, 0.60, 0.48)], [0.17, 0.155, 0.17], 0.06), 0.10)
        d = smin(d, chain(m, [(0.10, 0.95, 0.12), (0.11, 0.935, 0.38), (0.13, 0.60, 0.46)], [0.13, 0.125, 0.14], 0.06), 0.10)
        # Folds fan out from the neck, and hang straight over the knees.
        a = np.arctan2(q[:, 0], q[:, 2] + 0.10)
        down = np.clip((1.27 - q[:, 1]) * 4, 0, 1)
        d = d + 0.0115 * down * np.sin(a * 10 + 1.2 * np.sin(q[:, 1] * 8))
        d = d + 0.010 * np.clip((0.92 - q[:, 1]) * 5, 0, 1) * np.sin(q[:, 0] * 62)
        return smax(d, 0.60 - q[:, 1], 0.01)
    def rest(q):
        w = np.zeros((len(q), len(BONES)), F)
        up = step(1.0, 1.25, q[:, 1])
        w[:, 2], w[:, 0] = up, 1 - up
        return w
    p.add(surface(cape, (-0.34, 0.58, -0.28), (0.34, 1.43, 0.70), 0.0095, 4600), 0x2F5D62, 11, 0, rest)
    p.look['top'] = cape
    p.base()
    p.brows(0.9, color=0x8A4522)
    ring = [(0.056 * np.sin(a), 1.366 - 0.012 * np.cos(a), -0.008 + 0.056 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 20, endpoint=False)]
    p.add(tube(ring, 0.008, 7, True), 0xF3EEE2, 11, 0, 'chest')
    p.bottoms(0x4A5568, 15)
    p.footwear(0xB64A32, 0xEFE6D6)
    cap = p.scalp(0.008, 0.150, 0.045, 0.006)
    front = p.bangs([(-0.84, 0.116), (-0.46, 0.132), (-0.12, 0.122), (0.26, 0.134), (0.58, 0.126), (0.9, 0.112)], gap=0.032, sweep=0.4)
    round_ = p.ring(1.20, 5.08, 13, 0.088, 12, 0.021, flick=0.012)
    tufts = p.locks([([(x * 0.5, 0.196, z * 0.7), (x, 0.226 - abs(x) * 0.35, z * 1.1), (x * 1.7 + 0.006, 0.252 - abs(x) * 0.55, z * 1.55 - 0.004)], 0.021)
                     for x, z in ((-0.040, 0.020), (0.004, 0.036), (0.042, 0.016), (-0.026, -0.040), (0.030, -0.046), (0.0, -0.010))], 0.003)
    hair = p.mop(round_, cap=lambda q: smin(cap(q), front(q), 0.002))
    p.hairdo(lambda q: smin(hair(q), tufts(q), 0.004), 2800, gloss=0.2)
    p.look['freckles'] = 1.0
    return p


def florist(Person, name):
    p = Person(name, shoulders=0.186, chest=(0.166, 0.158, 0.116), waist=(0.142, 0.135, 0.108), hips=(0.150, 0.11, 0.114), arm=1.16, leg=1.06, neck=0.052,
               skin=0xE3AA83, hair=0x7A4322, size=1.07, eyes=0x5F8A5A,
               jaw=1.05, nose=(1.1, 1.35), smile=0.6, brow=1.2, eye=1.0, gap=1.02)
    p.top_layer(0x9A4A34, 13)
    p.base()
    p.brows(1.3)
    p.collar(0x9A4A34, 13)
    p.apron(0x3E4F46, length=0.44, ties=0x8A5A36, gloss=0.08)
    p.bottoms(0x3D4C63, 15, cuff=0.052)
    p.footwear(0x7A4E2C, 0xD8C6A2, boot=0.03)
    p.beard(1.5, 0.016)
    p.moustache(0.028, 0.008, 0.0095)
    cap = p.scalp(0.008, 0.150, 0.035, 0.004)
    peek = p.ring(-0.75, 0.75, 6, 0.134, 21, 0.0135, turn=0.35, flick=0.004) + p.ring(1.70, 4.58, 10, 0.052, 22, 0.020, flick=0.008)
    p.hairdo(p.mop(peek, cap=cap), 1500)
    def beanie(q):
        d = egg(q, (0, 0.160, -0.022), (0.090, 0.092, 0.106), -0.12)
        d = smin(d, egg(q, (0, 0.225, -0.055), (0.050, 0.042, 0.055)), 0.03)
        y = q[:, 1] + 0.16 * q[:, 2]
        a = np.arctan2(q[:, 0], q[:, 2] + 0.02)
        d = d - 0.0012 * np.sin(a * 24)
        roll = np.maximum(egg(q, (0, 0.158, -0.018), (0.0985, 0.10, 0.1145), -0.12) - 0.0014 * np.sin(a * 24), np.abs(y - 0.166) - 0.019)
        return smin(smax(d, 0.160 - y, 0.004), roll, 0.004)
    p.hairdo(beanie, 3000, 0x33505E, kind=11, gloss=0)
    # Secateurs in the apron pocket.
    z = p.front(p.look['top'], 0.04, 0.88) + 0.018
    for s in (1, -1):
        p.add(tube([(0.035, 0.86, z), (0.035 + s * 0.010, 0.915, z + 0.004)], 0.0055, 6), 0xC0392B, 0, 0.4, p.weigh)
    return p


def chef(Person, name):
    p = Person(name, shoulders=0.182, chest=(0.172, 0.155, 0.130), waist=(0.168, 0.14, 0.126), hips=(0.166, 0.115, 0.126), belly=0.045, arm=1.18, leg=1.08,
               skin=0xDDA077, hair=0x1E1614, sleeve='short', stubble=0.55, size=0.99,
               neck=0.054, jaw=1.02, face=1.06, cheek=1.10, nose=(0.85, 1.45), smile=0.4, brow=1.2, eye=0.92, gap=1.04, crown=0.97)
    p.top_layer(0x24344E)
    p.base()
    p.brows(1.35, 0.15)
    # Crossed jacket front.
    lapel = lambda q: np.maximum(np.abs((q[:, 0] - 0.01) - (q[:, 1] - 1.12) * 0.34) - 0.017, np.maximum(q[:, 1] - 1.36, np.maximum(1.0 - q[:, 1], -q[:, 2])))
    p.shell(lapel, 0xE9E0CC, 0.0145, target=600, h=0.0055)
    lapel2 = lambda q: np.maximum(np.abs((q[:, 0] + 0.01) + (q[:, 1] - 1.12) * 0.34) - 0.017, np.maximum(q[:, 1] - 1.36, np.maximum(1.135 - q[:, 1], -q[:, 2])))
    p.shell(lapel2, 0xE9E0CC, 0.0135, target=500, h=0.0055)
    p.apron(0x1C1E25, bib=False, length=0.47, wrap=True, ties=0x8E2B22, pocket=False)
    p.bottoms(0x2A2B31)
    p.footwear(0xE8E0D0)
    cap = p.scalp(0.008, 0.152, 0.05, 0.010, 0.0012, 40)
    top = p.ring(0.0, 5.90, 16, 0.166, 31, 0.0185) + p.ring(1.9, 4.38, 7, 0.070, 32, 0.022, flick=0.004)
    p.hairdo(p.mop(top, cap=cap), 1800)
    def band(q):
        y = q[:, 1] + 0.12 * q[:, 2]
        a = np.arctan2(q[:, 0], q[:, 2] + 0.016)
        d = egg(q, (0, 0.128, -0.016), (0.0745 * p.face + 0.0145, 0.106, 0.1085))
        d = np.maximum(d, np.abs(y - 0.158) - 0.0125) - 0.0022 * np.sin(a * 11 + y * 240)
        knot = chain(mirror(q), [(0.0, 0.175, -0.125), (0.026, 0.198, -0.135)], [0.012, 0.007], 0.002)
        return smin(d, knot, 0.005)
    p.hairdo(band, 900, 0xEFE6D2, hi=(0.15, 0.30, 0.15), kind=11, gloss=0)
    return p


def cook(Person, name):
    p = Person(name, shoulders=0.146, chest=(0.128, 0.145, 0.092), waist=(0.112, 0.13, 0.086), hips=(0.150, 0.11, 0.110), bust=0.8, arm=0.88, leg=0.96, neck=0.038,
               skin=0xE7B086, hair=0x1C1413, sleeve='short', size=0.96,
               jaw=0.84, face=1.02, cheek=1.12, nose=(0.4, 0.9), smile=0.8, grin=0.8, eye=1.16, lid=0.60, tilt=0.08, lash=0.6)
    p.top_layer(0xE8DFCB, 12)
    p.base()
    p.brows(1.0)
    p.apron(0x8E2B22, length=0.5)
    p.bottoms(0x33343C)
    p.footwear(0xE8E0D0)
    cap = p.scalp(0.008, 0.148, 0.035, 0.010)
    front = p.bangs([(-0.86, 0.108), (-0.52, 0.126), (-0.18, 0.122), (0.2, 0.124), (0.54, 0.126), (0.86, 0.108)], gap=0.02)
    sides = [dict(a=s * 1.14, end=0.030, r=0.0165, flick=0.004) for s in (1, -1)]
    back = p.ring(1.50, 4.78, 13, 0.082, 42, 0.0205, flick=-0.012)
    p.hairdo(p.mop(sides + back, cap=lambda q: smin(cap(q), front(q), 0.002)), 2200)
    tail = p.locks([([(0, 0.180, -0.098), (x * 0.8, 0.165, -0.142), (x, 0.085, -0.160), (x * 1.3, 0.000, -0.146), (x * 0.6, -0.055, -0.128)], 0.027) for x in (-0.018, 0.004, 0.022)], 0.003)
    p.hairdo(tail, 1000, lo=(-0.08, -0.09, -0.21), hi=(0.08, 0.23, -0.06), weight=p.tail_weight)
    def scarf(q):
        d = egg(q, (0, 0.131, -0.012), (0.0965, 0.1125, 0.1135))
        y = q[:, 1] + 0.42 * q[:, 2]
        d = smax(d, np.abs(y - 0.183) - 0.017, 0.005)
        return smin(d, chain(mirror(q), [(0.0, 0.236, 0.010), (0.022, 0.254, 0.006)], [0.009, 0.006], 0.002), 0.005)
    p.hairdo(scarf, 700, 0xC8402E, kind=11, gloss=0)
    return p


def slurper(Person, name):
    p = Person(name, shoulders=0.176, chest=(0.166, 0.155, 0.118), waist=(0.150, 0.135, 0.112), hips=(0.152, 0.11, 0.114), arm=1.12, leg=1.03, neck=0.05,
               skin=0xC98E66, hair=0x241814, sleeve='long',
               nose=(0.8, 1.0), long=0.005, jaw=1.0, lid=0.54, eye=1.0, smile=0.5)
    p.top_layer(0x5E7060, ease=0.018, hem=0.86)
    p.base()
    p.brows(1.2)
    hood = lambda q: smax(np.abs(egg(q, (0, 1.375, -0.075), (0.095, 0.072, 0.075), -0.5)) - 0.013, q[:, 1] - 1.41 - 0.3 * (q[:, 2] + 0.07), 0.01)
    p.add(surface(hood, (-0.14, 1.27, -0.19), (0.14, 1.46, 0.05), 0.0062, 900), 0x55675A, 11, 0, p.weigh)
    p.bottoms(0x39404F, 15)
    p.footwear(0xD8CDB8, 0xF1E9DA)
    cap = p.scalp(0.008, 0.150, 0.040, 0.008)
    front = p.bangs([(-0.86, 0.114), (-0.52, 0.122), (-0.2, 0.116), (0.14, 0.128), (0.5, 0.132), (0.86, 0.118)], gap=0.03, sweep=-0.4)
    rest = p.ring(1.20, 5.08, 15, 0.058, 52, 0.0215, flick=0.014)
    p.hairdo(p.mop(rest, cap=lambda q: smin(cap(q), front(q), 0.002)), 2700, gloss=0.2)
    return p


def espresso(Person, name):
    p = Person(name, shoulders=0.150, chest=(0.132, 0.146, 0.094), waist=(0.110, 0.13, 0.084), hips=(0.150, 0.11, 0.110), bust=0.85, arm=0.90, leg=0.97, neck=0.038,
               skin=0xD9A077, hair=0x7A3B22, sleeve='short', size=0.99, eyes=0x5E9468,
               jaw=0.76, face=0.97, cheek=1.06, nose=(0.55, 0.85), smile=0.6, brow=0.8, rouge=0.55, eye=1.14, lid=0.56, tilt=0.14, lash=1.0)
    p.top_layer(0x26272D)
    p.base()
    p.brows(0.85)
    p.apron(0x8A5433, length=0.50, kind=0, ties=0x3A2217, gloss=0.3)
    p.bottoms(0x2B2E38, 15)
    p.footwear(0x222126, 0xE8DFCF)
    # Loose auburn waves to the shoulder, parted on one side.
    cap = p.scalp(0.009, 0.176, 0.0, 0.05)
    front = p.bangs([(-0.94, 0.080), (-0.66, 0.104), (-0.37, 0.119), (-0.07, 0.131), (0.55, 0.126), (0.88, 0.084)], gap=0.029, sweep=0.35, part=(0.28, 0.180))
    long = p.ring(1.16, 5.12, 17, lambda a: -0.045 + 0.018 * np.sin(a * 7), 61, 0.0225, out=0.009, flick=0.012, part=0.016, turn=0.14)
    p.hairdo(p.mop(long, cap=lambda q: smin(cap(q), front(q), 0.002)), 3000, lo=(-0.15, -0.09, -0.17), hi=(0.15, 0.28, 0.13), weight=p.tail_weight, gloss=0.28)
    for s in (1, -1):
        c = p.head_point(s * 0.076, 0.046, 0.034)
        p.add(tube([c + v(0, 0.013 * np.cos(a), 0.013 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 12, endpoint=False)], 0.0018, 5, True), 0xE0B04A, 0, 0.9)
    return p


def waiter(Person, name):
    p = Person(name, shoulders=0.158, chest=(0.138, 0.155, 0.098), waist=(0.118, 0.135, 0.090), hips=(0.132, 0.11, 0.100), arm=0.92, leg=0.9, neck=0.042, stoop=0.25,
               skin=0xE8B793, hair=0xB9B3AA, sleeve='long', size=1.09,
               jaw=0.92, chin=0.002, long=0.006, face=0.98, crown=0.97, cheek=1.05, nose=(1.75, 1.45), smile=0.5, ears=1.25, eye=0.86, lid=0.46, age=0.9)
    p.top_layer(0xF3EDE0)
    p.base()
    p.brows(2.1, -0.6, 0xA8A299, 0.002)
    p.collar(0xF6F1E6)
    vest = lambda q: np.maximum(np.maximum(np.maximum(q[:, 1] - 1.40, p.neck + 0.038 - np.sqrt(q[:, 0] ** 2 + (q[:, 2] + 0.012) ** 2)), 0.92 - q[:, 1]), np.maximum(np.abs(q[:, 0]) - (p.shoulders - 0.034 + 0.12 * step(1.215, 1.13, q[:, 1])), np.where(q[:, 2] > 0.02, (q[:, 1] - 1.10) * 0.33 - np.abs(q[:, 0]) + 0.004, -1)))
    f = p.shell(vest, 0x1F2026, 0.019, target=2000, gloss=0.08, h=0.0065)
    p.tuck(f)
    p.buttons(0xD8B45E, (1.075, 1.03, 0.985), 0, f)
    tie = lambda q: chain(mirror(q), [(0.003, 1.336, 0.064), (0.032, 1.340, 0.060)], [0.007, 0.016], 0.004)
    p.add(surface(tie, (-0.06, 1.32, 0.0), (0.06, 1.39, 0.10), 0.0042, 240), 0x16161A, 11, 0.2, p.weigh)
    p.apron(0xF2EADB, bib=False, length=0.34, wrap=True, pocket=False)
    p.bottoms(0x202127)
    p.footwear(0x17161A)
    # Bald on top, silver at the sides.
    fluff = [(1.42, 0.125, 0.021), (1.62, 0.098, 0.024), (1.85, 0.122, 0.027), (2.12, 0.090, 0.028), (2.42, 0.116, 0.028), (2.72, 0.084, 0.028), (3.05, 0.108, 0.029)]
    def cloud(q):
        m, out = mirror(q), None
        for a, y, r in fluff:
            d = ball(m, (0.084 * np.sin(a) * p.face, y, -0.015 + 0.094 * np.cos(a)), r)
            out = d if out is None else smin(out, d, 0.010)
        return out
    p.hairdo(cloud, 1300)
    p.moustache(0.036, 0.007, 0.0125, 0.012)
    return p


def regular(Person, name):
    p = Person(name, shoulders=0.150, chest=(0.134, 0.148, 0.098), waist=(0.122, 0.13, 0.094), hips=(0.154, 0.11, 0.114), bust=0.8, arm=0.92, leg=0.98, neck=0.039,
               skin=0xF0C3A0, hair=0x8A4B2A, sleeve='long', eyes=0x7A8A4A,
               jaw=0.78, face=0.99, nose=(0.6, 0.9), smile=0.65, eye=1.12, lid=0.58, lash=0.5, lips=1.15)
    p.top_layer(0x8F3E2E, ease=0.017)
    p.base()
    p.brows(0.9)
    def scarf(q):
        y = q[:, 1] - 1.372
        r = np.sqrt((q[:, 0] / 1.05) ** 2 + (q[:, 2] + 0.008) ** 2)
        return np.sqrt((r - 0.062) ** 2 + (y / 1.35) ** 2) - 0.026 - 0.003 * np.sin(y * 190 + 3 * np.arctan2(q[:, 0], q[:, 2]))
    p.add(surface(scarf, (-0.12, 1.31, -0.12), (0.12, 1.43, 0.12), 0.0062, 900), 0xD9A441, 13, 0, p.weigh)
    p.bottoms(0x4A443E)
    p.footwear(0x5A3322)
    cap = p.scalp(0.008, 0.150, 0.03, 0.05)
    front = p.bangs([(-0.9, 0.106), (-0.6, 0.124), (-0.32, 0.12), (-0.05, 0.127), (0.22, 0.119), (0.52, 0.125), (0.88, 0.106)], gap=0.02)
    bob = p.ring(1.16, 5.12, 17, 0.026, 4, 0.0215, out=0.007, flick=-0.004)
    p.hairdo(p.mop(bob, cap=lambda q: smin(cap(q), front(q), 0.002)), 2700)
    return p


def bookseller(Person, name):
    p = Person(name, shoulders=0.146, chest=(0.138, 0.145, 0.108), waist=(0.140, 0.13, 0.108), hips=(0.160, 0.115, 0.122), bust=0.9, belly=0.015, arm=0.92, leg=0.98, neck=0.040,
               stoop=1.0, skin=0xEBBF9F, hair=0xCFC8BE, sleeve='long', size=0.95, eyes=0x5A8AA0,
               jaw=0.86, face=1.03, cheek=1.22, nose=(1.0, 1.25), smile=0.85, eye=0.98, lid=0.50, lash=0.3, age=0.8)
    p.top_layer(0xE9DDC4)
    p.base()
    p.brows(0.9, -0.4, 0xA59C90)
    p.collar(0xEFE5D0)
    cardigan = lambda q: np.maximum(np.maximum(np.maximum(q[:, 1] - 1.40, p.neck + 0.030 - np.sqrt(q[:, 0] ** 2 + (q[:, 2] + 0.012) ** 2)), 0.70 - q[:, 1]), np.where(q[:, 2] > 0.0, 0.034 + (q[:, 1] - 1.0) * 0.06 - np.abs(q[:, 0]), -1))
    u = lambda q: p.along(q)[0]
    sleeves = lambda q: np.maximum(p.sleeve_line(q, 0.066, 0.056, 0.048, UPPER_ + FORE_ - 0.02) - 0.002 * np.sin(u(q) * 210), -u(q))
    from people import UPPER as UPPER_, FORE as FORE_
    f = p.shell(cardigan, 0x5F6B3C, 0.021, target=2200, lo=(-0.27, 0.68, -0.2), flare=0.10, loose=0.05)
    p.add(p.sides(sleeves, (0.12, 0.86, -0.1), (0.60, 1.40, 0.14), 0.0078, 1100, None, p.elbow), 0x5F6B3C, 11, 0, p.weigh)
    p.tuck(lambda q: np.minimum(f(q), sleeves(q)) - 0.012 * (np.abs(q[:, 0]) > 0.10))
    for y in (1.13, 1.05, 0.97):
        p.add(blob((0.043, y, p.front(f, 0.043, y)), (0.007, 0.007, 0.004), 4, 8), 0xC7923E, 0, 0.5, p.weigh)
    p.bottoms(0x5B4438, wide=1.15, cuff=0.058)
    p.footwear(0x7B3B2A)
    p.glasses(0x8E3A2C, 0.0245)
    cap = p.scalp(0.013, 0.180, 0.045, 0.02)
    front = p.bangs([(-0.95, 0.100), (-0.62, 0.127), (-0.27, 0.144), (0.31, 0.142), (0.64, 0.126), (0.95, 0.100)], gap=0.022, sweep=0.3, thick=0.0165, part=(0.03, 0.184))
    back = p.ring(1.35, 4.93, 14, 0.070, 71, 0.0215, out=0.005, flick=-0.010)
    hair = p.mop(back, cap=lambda q: smin(cap(q), front(q), 0.002))
    bun = lambda q: egg(q, (0, 0.256, -0.040), (0.050, 0.040, 0.050)) - 0.0035 * np.sin(np.arctan2(q[:, 0], q[:, 2] + 0.040) * 2 + q[:, 1] * 150)
    p.hairdo(lambda q: smin(hair(q), bun(q), 0.004), 2700, hi=(0.15, 0.33, 0.14), gloss=0.12)
    p.add(tube([p.head_point(-0.062, 0.282, -0.030), p.head_point(0.066, 0.238, -0.048)], 0.0036, 6), 0x9C3F33, 0, 0.4)
    return p


def reader(Person, name):
    p = Person(name, shoulders=0.164, chest=(0.146, 0.150, 0.102), waist=(0.128, 0.13, 0.094), hips=(0.146, 0.11, 0.108), arm=0.98, neck=0.044,
               skin=0x8A5638, hair=0x17100F, sleeve='long', eyes=0x4E2A18,
               jaw=1.02, nose=(0.7, 1.35), smile=0.6, eye=1.08, lid=0.56, long=0.002)
    p.top_layer(0xD79A3C, 12, ease=0.016)
    p.base()
    p.brows(1.1)
    roll = [((p.neck + 0.030) * np.sin(a), p.above((p.neck + 0.036) * np.sin(a), (p.neck + 0.036) * np.cos(a) - 0.012, 0.016) + 0.010, (p.neck + 0.030) * np.cos(a) - 0.012) for a in np.linspace(0, 2 * np.pi, 20, endpoint=False)]
    p.add(tube(roll, 0.011, 7, True), 0xC98C32, 11, 0, 'chest')
    p.bottoms(0x4C5E80, 15, cuff=0.044)
    p.footwear(0xE7DECE, 0xF6F0E4)
    afro = lambda q: smax(egg(q, (0, 0.165, -0.026), (0.112, 0.112, 0.118)) - 0.0075 * bumps(q, 92), -egg(q, (0, 0.068, 0.110), (0.074, 0.084, 0.090)), 0.012)
    ears = lambda q: smax(afro(q), -egg(mirror(q), (0.092, 0.070, 0.020), (0.036, 0.050, 0.045)), 0.012)
    p.hairdo(lambda q: smax(ears(q), 0.045 - q[:, 1], 0.012), 2400, gloss=0.02)
    p.glasses(0x2B2320, 0.0235, True)
    return p


def baker(Person, name):
    p = Person(name, shoulders=0.182, chest=(0.180, 0.155, 0.138), waist=(0.190, 0.15, 0.145), hips=(0.178, 0.12, 0.135), belly=0.085, arm=1.22, leg=1.10, skin=0xEDB594, hair=0x6B4128, sleeve='rolled', size=0.99,
               neck=0.057, jaw=1.10, face=1.08, cheek=1.32, nose=(1.35, 1.7), smile=0.85, eye=0.94, gap=1.04, crown=0.95)
    p.top_layer(0xF4EEE1)
    p.parts[p.band]['tri'] = p.parts[p.band]['tri'][:0]
    p.base()
    p.brows(1.4)
    collar = [((p.neck + 0.034) * np.sin(a), p.above((p.neck + 0.034) * np.sin(a), (p.neck + 0.034) * np.cos(a) - 0.012, 0.010) + 0.004, (p.neck + 0.034) * np.cos(a) - 0.012) for a in np.linspace(0, 2 * np.pi, 20, endpoint=False)]
    p.add(tube(collar, 0.012, 7, True), 0xF7F2E7, 11, 0, 'chest')
    for x in (-0.05, 0.05):
        p.buttons(0x8C8B87, (1.27, 1.21, 1.15, 1.09), x)
    f = p.apron(0x3C5878, bib=True, length=0.46, wrap=True, ties=0xE8DEC8)
    p.tuck(f)
    p.bottoms(0x5B6470)
    p.footwear(0x2B2A2E)
    p.moustache(0.037, 0.006, 0.0125, 0.012)
    cap = p.scalp(0.008, 0.150, 0.05, 0.010)
    p.hairdo(p.mop(p.ring(1.30, 4.98, 10, 0.066, 81, 0.023, flick=0.006) + p.ring(-0.7, 0.7, 4, 0.142, 82, 0.018), cap=cap), 1500)
    def hat(q):
        a = np.arctan2(q[:, 0], q[:, 2] + 0.018)
        y = q[:, 1] + 0.10 * q[:, 2]
        d = np.maximum(egg(q, (0, 0.130, -0.016), (0.094, 0.140, 0.1115)), np.abs(y - 0.190) - 0.027)
        puff = egg(q, (0.022, 0.262, -0.026), (0.112, 0.052, 0.118)) - 0.005 * np.sin(a * 13)
        puff = smin(puff, egg(q, (-0.03, 0.275, 0.0), (0.080, 0.044, 0.086)), 0.03)
        return smin(d, puff, 0.012)
    p.hairdo(hat, 1500, 0xF7F2E8, lo=(-0.15, 0.13, -0.17), hi=(0.16, 0.36, 0.15), kind=11, gloss=0)
    return p


def helper(Person, name):
    p = Person(name, shoulders=0.152, chest=(0.138, 0.148, 0.102), waist=(0.128, 0.13, 0.098), hips=(0.166, 0.115, 0.122), bust=0.95, arm=0.98, leg=1.04, neck=0.040,
               skin=0xA66C48, hair=0x20140F, size=0.97,
               jaw=0.84, face=1.03, cheek=1.15, nose=(0.5, 1.2), smile=0.85, grin=0.9, rouge=0.3, eye=1.14, lid=0.58, lash=0.7, tilt=0.06)
    p.top_layer(0xC7D3CF, 12)
    p.base()
    p.brows(1.0)
    p.apron(0xB8622F, length=0.46)
    p.bottoms(0x51493F)
    p.footwear(0xEDE5D5)
    cap = p.scalp(0.005, 0.156, 0.03, 0.010, 0)
    p.hairdo(lambda q: smax(cap(q), q[:, 1] - 0.13, 0.004), 500)
    def wrap(q):
        d = egg(q, (0, 0.148, -0.030), (0.092, 0.098, 0.112), -0.2)
        d = d - 0.0036 * np.sin(q[:, 1] * 95 + 40 * q[:, 2] + 2.2 * np.sin(q[:, 0] * 26))
        d = smax(d, 0.148 - q[:, 1] - 0.40 * np.clip(0.06 - q[:, 2], 0, 1), 0.006)
        knot = np.minimum(ball(q, (0.012, 0.236, 0.022), 0.024), limb(q, (0.012, 0.236, 0.02), (0.052, 0.258, 0.012), 0.017, 0.010))
        return smin(smin(d, knot, 0.008), limb(q, (0.012, 0.236, 0.02), (-0.034, 0.256, 0.018), 0.016, 0.009), 0.006)
    p.hairdo(wrap, 1600, 0xD8A03C, kind=11, gloss=0.03)
    for s in (1, -1):
        c = p.head_point(s * 0.083, 0.052, -0.008)
        p.add(tube([c + v(0, 0.012 * np.cos(a), 0.012 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 12, endpoint=False)], 0.0018, 5, True), 0xE0B04A, 0, 0.9)
    return p


def digger(Person, name):
    p = Person(name, shoulders=0.156, chest=(0.138, 0.148, 0.098), waist=(0.118, 0.13, 0.088), hips=(0.154, 0.11, 0.112), bust=0.85, arm=0.95, neck=0.039,
               skin=0x7A4A32, hair=0x1A100E, sleeve='wide', eyes=0x5A3018,
               jaw=0.82, nose=(0.5, 1.25), smile=0.65, rouge=0.4, eye=1.14, lid=0.58, tilt=0.10, lash=0.8)
    p.top_layer(0xC24B34, ease=0.018, hem=0.88)
    p.base()
    p.brows(1.0)
    p.collar(0xEBD9B0, open_=0.010, height=0.022)
    stripe = lambda q: np.maximum(np.abs(q[:, 1] - 1.165) - 0.021, -1 + 0 * q[:, 0])
    p.shell(stripe, 0xF0DEB4, 0.0235, target=700)
    p.bottoms(0x2F3B57, 15, wide=1.12, cuff=0.058)
    p.footwear(0xE9C04E, 0xF6F0E4)
    afro = lambda q: egg(q, (0, 0.172, -0.030), (0.128, 0.118, 0.126)) - 0.0090 * bumps(q, 84)
    p.hairdo(lambda q: smax(smax(smax(afro(q), -egg(q, (0, 0.066, 0.118), (0.074, 0.086, 0.094)), 0.014), -egg(mirror(q), (0.098, 0.060, 0.026), (0.034, 0.05, 0.05)), 0.012), 0.035 - q[:, 1], 0.014), 2600, gloss=0.02, lo=(-0.17, 0.0, -0.19), hi=(0.17, 0.32, 0.14))
    headphones(p, 0xEDE4D0, 0.137, 0.128)
    return p


def dancer(Person, name):
    p = Person(name, shoulders=0.160, chest=(0.136, 0.155, 0.094), waist=(0.110, 0.135, 0.082), hips=(0.130, 0.11, 0.098), arm=0.88, leg=0.86, neck=0.041,
               skin=0xEDBE9B, hair=0xC08A3E, sleeve='short', size=1.08, stubble=0.4, eyes=0x4E90B4,
               jaw=0.98, chin=0.002, long=0.004, face=0.96, nose=(0.9, 0.92), smile=0.95, grin=0.9, eye=1.04, lid=0.56)
    p.top_layer(0xE9DFC8, 12, hem=0.925)
    p.base()
    p.brows(1.1, color=0x8F6428)
    p.bottoms(0x7A3B2E, 11, wide=0.92, cuff=0.082)
    p.footwear(0x2A2421, boot=0.02)
    belt = lambda q: np.maximum(np.abs(q[:, 1] - 0.935) - 0.014, -1 + 0 * q[:, 0])
    p.shell(belt, 0x3A2318, 0.018, 0, 0.3, 500)
    cap = p.scalp(0.008, 0.154, 0.0, 0.05)
    front = p.bangs([(-0.94, 0.072), (-0.66, 0.106), (-0.38, 0.122), (-0.12, 0.134), (0.22, 0.126), (0.56, 0.110), (0.92, 0.072)], gap=0.026, sweep=0.3, part=(0.05, 0.178))
    mane = p.ring(1.18, 5.10, 17, lambda a: -0.014 + 0.016 * np.sin(a * 8), 91, 0.0220, out=0.007, flick=0.018)
    p.hairdo(p.mop(mane, cap=lambda q: smin(cap(q), front(q), 0.002)), 2900, lo=(-0.15, -0.08, -0.18), hi=(0.15, 0.28, 0.13), weight=p.tail_weight, gloss=0.25)
    headphones(p, 0x2F9C95, 0.107, 0.100)
    return p


def headphones(p, color, top, side):
    arc = []
    for a in np.linspace(-1.75, 1.75, 17):
        arc.append(p.head_point(np.sin(a) * (side - 0.004), 0.120 + np.cos(a) * (top - 0.004) + 0.012, -0.014))
    p.add(tube(arc, 0.0075, 7), 0x25232A, 0, 0.35)
    for s in (1, -1):
        x = 0.083 * p.face
        cup = lambda q, s=s: smax(np.linalg.norm((q - v(s * x, 0.100, -0.010))[:, 1:], axis=1) - 0.034, np.abs(q[:, 0] - s * (x + 0.010)) - 0.016, 0.008)
        p.hairdo(cup, 420, color, (min(s * 0.06, s * 0.125), 0.05, -0.06), (max(s * 0.06, s * 0.125), 0.15, 0.04), 0.0045, kind=0, gloss=0.4)


def coat(p, color, hem=0.62, flare=0.55, ease=0.022):
    """A coat that swings from the waist, with its sleeves and a row of buttons."""
    from people import FORE, UPPER
    region = lambda q: np.maximum(np.maximum(q[:, 1] - 1.40, p.neck + 0.028 - np.sqrt(q[:, 0] ** 2 + (q[:, 2] + 0.012) ** 2)), hem - q[:, 1])
    u = lambda q: p.along(q)[0]
    sleeves = lambda q: np.maximum(p.sleeve_line(q, 0.068, 0.059, 0.055, UPPER + FORE - 0.022), -u(q))
    f = p.shell(region, color, ease, target=2400, lo=(-0.32, hem - 0.02, -0.27), hi=(0.32, 1.42, 0.30), flare=flare, loose=0.07)
    p.add(p.sides(sleeves, (0.10, 0.84, -0.11), (0.60, 1.40, 0.15), 0.0078, 1100, None, p.elbow), color, 11, 0, p.weigh)
    p.tuck(lambda q: np.minimum(f(q), sleeves(q)) - 0.012 * (np.abs(q[:, 0]) > 0.10))
    seam = lambda q: smax(f(q) - 0.0035, np.maximum(np.abs(q[:, 0] - 0.004) - 0.024, np.maximum(-q[:, 2], q[:, 1] - 1.31)), 0.003)
    p.add(surface(seam, (-0.03, hem - 0.01, 0.02), (0.04, 1.32, 0.30), 0.0062, 420), color, 11, 0, lambda q: p.weigh(q, 0.07), lambda q, t: t * 0.92)
    return f


def stroller(Person, name):
    p = Person(name, shoulders=0.148, chest=(0.130, 0.145, 0.094), waist=(0.108, 0.13, 0.083), hips=(0.146, 0.11, 0.108), bust=0.8, arm=0.88, leg=0.94, neck=0.038,
               skin=0xF0C4A2, hair=0x3B241C, sleeve='long', size=0.99, eyes=0x5B3A22,
               jaw=0.80, face=0.99, cheek=1.08, nose=(0.5, 0.85), smile=0.6, eye=1.12, lid=0.58, lash=0.7)
    p.top_layer(0x35506B)
    p.base()
    p.brows(0.85)
    f = coat(p, 0x35566E, 0.56, 0.62)
    p.buttons(0xD9B26A, (1.22, 1.11, 1.00, 0.89), 0.004, lambda q: f(q) - 0.0035, 0.0085)
    def scarf(q):
        y = q[:, 1] - 1.376
        r = np.sqrt((q[:, 0] / 1.05) ** 2 + (q[:, 2] + 0.008) ** 2)
        d = np.sqrt((r - 0.066) ** 2 + (y / 1.35) ** 2) - 0.029 - 0.003 * np.sin(y * 120 + 3 * np.arctan2(q[:, 0], q[:, 2]))
        return smin(d, limb(q, (0.040, 1.36, 0.085), (0.052, 1.17, 0.135), 0.024, 0.027), 0.01)
    p.add(surface(scarf, (-0.13, 1.12, -0.13), (0.13, 1.44, 0.18), 0.0062, 1100), 0xE2C48A, 11, 0, p.weigh)
    p.bottoms(0x2C2A33, wide=0.84, cuff=0.034)
    p.footwear(0x7A4527, 0x3A2419, boot=0.09)
    cap = p.scalp(0.008, 0.150, 0.0, 0.05)
    front = p.bangs([(-0.88, 0.104), (-0.56, 0.122), (-0.26, 0.126), (0.06, 0.121), (0.4, 0.128), (0.86, 0.108)], gap=0.022, sweep=0.3)
    long = p.ring(1.16, 5.12, 17, -0.022, 102, 0.0220, out=0.007, flick=0.006)
    p.hairdo(p.mop(long, cap=lambda q: smin(cap(q), front(q), 0.002)), 2800, lo=(-0.15, -0.08, -0.17), weight=p.tail_weight)
    beret = lambda q: smin(smax(egg(q, (0.012, 0.214, -0.030), (0.112, 0.036, 0.112), -0.22), 0.150 - q[:, 1], 0.01), limb(q, (0.014, 0.246, -0.034), (0.018, 0.266, -0.036), 0.005, 0.004), 0.006)
    p.hairdo(beret, 1300, 0xB5483A, kind=11, gloss=0)
    p.umbrella(0xC4473A, 0xF0D9A8, 0.48, 0.76)
    return p


def child(Person, name):
    p = Person(name, big=1.34, shoulders=0.140, chest=(0.134, 0.145, 0.100), waist=(0.132, 0.13, 0.100), hips=(0.146, 0.11, 0.112), arm=1.02, leg=1.02, neck=0.040,
               skin=0xF3C6A4, hair=0x2C1B17, sleeve='long', size=0.70, eyes=0x4A2C1C,
               jaw=0.86, face=1.04, cheek=1.22, nose=(0.25, 0.85), smile=0.95, grin=0.9, eye=1.20, lid=0.64, gap=1.04, blush=1.7)
    p.top_layer(0xE3A92C)
    p.base()
    p.brows(0.9, lift=0.002)
    f = coat(p, 0xF0B934, 0.60, 0.85, 0.026)
    p.buttons(0xF4E9CF, (1.20, 1.08, 0.96), 0.004, lambda q: f(q) - 0.0035, 0.011)
    hood = lambda q: smax(np.abs(egg(q, (0, 1.372, -0.085), (0.112, 0.082, 0.086), -0.5)) - 0.014, q[:, 1] - 1.412 - 0.3 * (q[:, 2] + 0.07), 0.01)
    p.add(surface(hood, (-0.16, 1.24, -0.22), (0.16, 1.47, 0.05), 0.0062, 1000), 0xE3A92C, 11, 0, p.weigh)
    p.bottoms(0x4F6487, wide=0.90, cuff=0.033)
    p.footwear(0xC23F33, 0xF0E4CC, boot=0.13)
    cap = p.scalp(0.008, 0.150, 0.03, 0.05)
    front = p.bangs([(-0.84, 0.118), (-0.45, 0.13), (-0.05, 0.126), (0.36, 0.131), (0.84, 0.118)], gap=0.022)
    bob = p.ring(1.18, 5.10, 15, 0.040, 112, 0.0220, out=0.006, flick=0.008)
    sprout = p.locks([([(0.0, 0.215, -0.010), (x * 0.6, 0.246, -0.012), (x, 0.268, -0.010)], 0.012) for x in (-0.030, 0.0, 0.028)], 0.003)
    hair = p.mop(bob, cap=lambda q: smin(cap(q), front(q), 0.002))
    p.hairdo(lambda q: smin(hair(q), sprout(q), 0.005), 2800)
    p.add(tube([p.head_point(0.010 * np.sin(a), 0.226, -0.011 + 0.010 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 10, endpoint=False)], 0.0045, 6, True), 0xC23F33, 0, 0.2)
    p.umbrella(0x3E9C93, 0xF4E4B8, 0.47, 0.84)
    return p


CAST = dict(barista=barista, regular=regular, barber=barber, client=client, florist=florist, chef=chef, cook=cook, slurper=slurper,
            espresso=espresso, waiter=waiter, bookseller=bookseller, reader=reader, baker=baker, helper=helper, digger=digger, dancer=dancer, stroller=stroller, child=child)
