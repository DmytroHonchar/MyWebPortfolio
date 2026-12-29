"""Sculpts the shop staff and customers, and packs them for the website.

  blender -b --factory-startup --python art/people.py -- [names] [--faces] [--sheet out.png] [--save people.blend]

With no names, everyone is rebuilt into public/models/people.bin.gz.
Axes: y up, z forward, x to the person's left. Metres.
"""
import gzip
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt import *  # noqa: E402,F403

HIP, SHOULDER, NECK = 0.86, 1.278, 1.395
UPPER, FORE, THIGH, SHIN = 0.275, 0.255, 0.40, 0.385
ANKLE = HIP - THIGH - SHIN
GRIP = 0.078  # from the wrist to the middle of the palm
ARM = v(0.70, -0.70, 0.10) / np.linalg.norm(v(0.70, -0.70, 0.10))
HEAD = 1.13  # heads are a touch large, so faces read from the street
ROUND = 0.088  # painted faces are measured along an arc of this radius
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'tail', 'prop',
         'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR',
         'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR',
         *(f'{part}{i}{side}' for side in 'LR' for part, n in (('index', 3), ('rest', 3), ('thumb', 2)) for i in range(1, n + 1)),
         # Helpers that keep limbs round: the shoulder without twist, the elbow half bent, the wrist end of the forearm.
         *(f'{part}{side}' for side in 'LR' for part in ('swing', 'elbow', 'turn'))]
B = {n: i for i, n in enumerate(BONES)}
# Joints of the open left hand: fingers along z, thumb up, palm towards -x, grip at 0.
# The last three fingers bend together, so their joints share one height.
KNUCKLE, MIDDLE, LAST = -0.003, 0.032, 0.056
FINGERS = [(0.0290, 0.13, 0.0200, 0.0096), (0.0095, 0.035, 0.0225, 0.0099), (-0.0098, -0.06, 0.0195, 0.0096), (-0.0282, -0.16, 0.0125, 0.0086)]
THUMB = [v(0.014, 0.019, -0.056), v(0.002, 0.045, -0.035), v(-0.008, 0.066, 0.004)]
SKIN, CLOTH, STRIPE, PLAID, HAIR, DENIM, PLAIN = 10, 11, 12, 13, 14, 15, 0


def rgb(h):
    return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], F) / 255


def number_of(c):
    return int(sum(int(np.clip(x, 0, 1) * 255) << k for x, k in zip(c, (16, 8, 0))))


class Person:
    def __init__(self, name, **look):
        self.name = name
        self.look = {
            'shoulders': 0.165, 'chest': (0.150, 0.150, 0.105), 'waist': (0.135, 0.13, 0.10), 'hips': (0.150, 0.11, 0.115),
            'belly': 0.0, 'bust': 0.0, 'arm': 1.0, 'leg': 1.0, 'neck': 0.046, 'stoop': 0.0,
            'jaw': 1.0, 'chin': 0.0, 'long': 0.0, 'face': 1.0, 'crown': 1.0, 'cheek': 1.0, 'ears': 1.0, 'brow': 1.0,
            'nose': (0.7, 1.0), 'smile': 0.4, 'lips': 1.0, 'wide': 1.0, 'grin': 0.0,
            # Eyes: size, spacing, tilt of the outer corner, how far the lid is raised, and the lashes.
            'eye': 1.0, 'gap': 1.0, 'tilt': 0.0, 'lid': 0.52, 'lash': 0.0,
            'big': 1.0, 'age': 0.0, 'blush': 1.0,
            'skin': 0xE0A37C, 'hair': 0x2E1D17, 'sleeve': 'rolled', 'size': 1.0,
            **look,
        }
        self.parts = []
        L = self.look
        self.at_eye = v(0.0325 * L['gap'], 0.0985, 0.0640)
        self.ball = 0.0150 * L['eye']
        self.H = HEAD * L['big']
        self.brow_look = (1.0, 0.0, None, 0.0)
        self.hair_shapes = []
        self.lip = None
        self.S = v(L['shoulders'], SHOULDER, -0.008)
        self.E = self.S + ARM * UPPER
        self.W = self.E + ARM * FORE

    def __getattr__(self, key):
        try:
            return self.__dict__['look'][key]
        except KeyError:
            raise AttributeError(key)

    # ---- shapes -------------------------------------------------------
    def torso(self, p, ease=0.0):
        cw, ch, cd = self.chest
        ww, wh, wd = self.waist
        hw, hh, hd = self.hips
        s = self.stoop
        d = egg(p, (0, 1.19, -0.006 - 0.02 * s), (cw, ch, cd), 0.12 * s)
        d = smin(d, egg(p, (0, 1.045, 0.004 + self.belly * 0.4), (ww, wh, wd + self.belly * 0.45)), 0.07)
        if self.belly:
            d = smin(d, egg(p, (0, 1.02, 0.05 + self.belly * 0.55), (ww * 0.92, 0.125, 0.07 + self.belly * 0.5)), 0.07)
        d = smin(d, egg(p, (0, 0.905, -0.004), (hw, hh, hd)), 0.06)
        q = mirror(p)
        d = smin(d, limb(q, (0, 1.305, -0.018 - 0.02 * s), (self.shoulders - 0.014, 1.284, -0.01), 0.050, 0.044), 0.05)
        d = smin(d, limb(q, (0.02, 1.362, -0.016), (self.shoulders * 0.78, 1.305, -0.014), 0.028, 0.026), 0.04)
        d = smin(d, limb(p, (0, 1.30, -0.022 - 0.01 * s), (0, 1.375, -0.008), 0.066, self.neck + 0.006), 0.045)
        if self.bust:
            d = smin(d, ball(q, (0.058, 1.185, 0.07), 0.052 * self.bust), 0.05)
        return d - ease

    def sleeve_line(self, p, r1, r2, r3, end):
        """Both arms, from the shoulder to `end` along the arm."""
        q = mirror(p)
        a = self.arm
        stop = self.S + ARM * min(end, UPPER)
        d = limb(q, self.S, stop, r1 * a, (r1 + (r2 - r1) * min(1, end / UPPER)) * a)
        if end > UPPER:
            d = smin(d, limb(q, self.E, self.S + ARM * end, r2 * a, r3 * a), 0.02)
        return d

    def along(self, p):
        q = mirror(p) - self.S
        u = q @ ARM
        return u, np.linalg.norm(q - u[:, None] * ARM, axis=1)

    def elbow(self, p):
        """How far past the elbow, or the cuff, a point is."""
        u, r = self.along(p)
        cuff = u - (UPPER + FORE - 0.02) if self.sleeve == 'long' else 1
        return np.where(r < 0.11, np.where(u < UPPER + FORE / 2, u - UPPER, cuff), 1)

    def shirt(self, p, ease=0.010, hem=0.84):
        u, _ = self.along(p)
        end = {'long': UPPER + FORE - 0.012, 'rolled': UPPER + 0.080, 'short': 0.15, 'wide': UPPER + FORE - 0.06}[self.sleeve]
        wide = 1.25 if self.sleeve == 'wide' else 1.0
        d = self.torso(p, ease)
        arm = self.sleeve_line(p, 0.0525, 0.047 * wide, 0.040 * wide * wide, end)
        # Creases gather inside the elbow and above the cuff.
        fold = np.exp(-(((u - UPPER) / 0.07) ** 2)) + (0.8 * np.exp(-(((u - end + 0.05) / 0.05) ** 2)) if self.sleeve == 'long' else 0)
        arm = arm + 0.0035 * fold * np.sin(u * 150 + 5 * p[:, 2] / 0.05)
        d = smin(d, arm, 0.035)
        if self.sleeve in ('rolled', 'short'):
            at = self.S + ARM * end
            cuff = limb(mirror(p), at - ARM * 0.016, at + ARM * 0.012, 0.052 * self.arm if self.sleeve == 'rolled' else 0.056 * self.arm, 0.051 * self.arm)
            cuff = smax(cuff, np.abs(u - end) - 0.019, 0.006)
            d = smin(d, cuff, 0.004)
        if self.sleeve == 'long':
            # A ribbed cuff, roomy enough for the wrist to bend in.
            at = self.S + ARM * end
            cuff = limb(mirror(p), at - ARM * 0.034, at + ARM * 0.006, 0.0385 * self.arm, 0.0405 * self.arm)
            d = smin(d, smax(cuff, np.abs(u - end + 0.012) - 0.018, 0.006), 0.004)
        waist = np.exp(-(((p[:, 1] - 0.99) / 0.07) ** 2))
        d = d + 0.0032 * waist * np.sin(p[:, 1] * 95 + 26 * np.abs(p[:, 0]) + 2 * np.sin(p[:, 0] * 40))
        # Neckline.
        around = np.sqrt(p[:, 0] ** 2 + (p[:, 2] + 0.012) ** 2) - self.neck - 0.036
        d = smax(d, -np.maximum(around, 1.285 - p[:, 1]), 0.005)
        return smax(d, hem - p[:, 1], 0.012)

    def legs(self, p, wide=1.0, cuff=0.048, end=ANKLE + 0.01):
        q = mirror(p)
        g = self.leg
        hw, hh, hd = self.hips
        x = 0.082 + max(0, hw - 0.15) * 0.4
        d = egg(p, (0, 0.90, -0.004), (hw + 0.004, hh, hd + 0.004))
        knee = (x + 0.004, HIP - THIGH, 0.008)
        leg = limb(q, (x, HIP - 0.02, 0), knee, 0.079 * g * wide, 0.056 * g * wide)
        leg = smin(leg, limb(q, knee, (x + 0.004, end, -0.004), 0.056 * g * wide, cuff * g * wide), 0.03)
        y = p[:, 1]
        crease = 0.45 * np.exp(-(((y - knee[1]) / 0.05) ** 2)) + 1.2 * np.exp(-(((y - end - 0.05) / 0.05) ** 2))
        leg = leg + 0.0035 * crease * np.sin(y * 130 + p[:, 2] * 30)
        d = smin(d, leg, 0.035)
        d = smax(d, y - 0.985, 0.01)
        return smax(d, end - y, 0.008)

    def shoes(self, p, toe=0.112, boot=0.0):
        q = mirror(p)
        x = 0.086
        d = limb(q, (x, 0.043, -0.028), (x + 0.010, 0.036, toe), 0.043, 0.037)
        d = smin(d, limb(q, (x, 0.05, -0.012), (x, 0.092 + boot, -0.012), 0.044, 0.046), 0.03)
        d = smax(d, 0.012 - p[:, 1], 0.006)
        sole = slab(q, (x + 0.004, 0.010, 0.036), (0.046, 0.011, 0.118), 0.010)
        sole = smax(sole, egg(q, (x + 0.004, 0.010, 0.036), (0.052, 0.06, 0.124)), 0.004)
        return smin(d, sole, 0.004)

    def skull(self, p):
        w = self.face
        return egg(p, (0, 0.130, -0.014), (0.0758 * w, 0.089 * self.crown, 0.092))

    def face_shape(self, p, detail=True, lips=True):
        """Head in its own space: the base of the skull is at 0."""
        q = mirror(p)
        w, j, low = self.face, self.jaw, self.long
        d = self.skull(p)
        # One soft form: full cheeks that run into a small chin.
        d = smin(d, limb(p, (0, 0.098, 0.014), (0, 0.0385 - low, 0.0455 + self.chin), 0.062 * w, 0.0225 * j), 0.05)
        d = smin(d, limb(q, (0.028 * w, 0.050 - low * 0.7, 0.027), (0.049 * w * j ** 0.5, 0.072 - low * 0.3, 0.0), 0.0210 * j, 0.0245), 0.040)
        d = smin(d, ball(q, (0.0375 * w, 0.0745, 0.043), 0.0270 * (0.5 + 0.5 * self.cheek)), 0.036)
        d = smin(d, limb(p, (0, -0.075, -0.022), (0, 0.055, -0.014), self.neck / self.H, self.neck * 0.97 / self.H), 0.028)
        if not detail:
            return d
        # The eyes and mouth are painted on by the website. Only the nose stands out.
        d = smax(d, -egg(q, (0.031 * w, 0.1035, 0.1060), (0.024, 0.0135, 0.0265)), 0.022)
        length, width = self.nose[0], 0.5 + 0.5 * self.nose[1]
        tip = 0.0800 + 0.0135 * length
        d = smin(d, limb(p, (0, 0.104, 0.0715 + 0.003 * length), (0, 0.0835, tip - 0.0055), 0.0045, 0.0058 * width), 0.016)
        d = smin(d, egg(p, (0, 0.0815, tip - 0.0010), (0.0066 * width, 0.0058 * width ** 0.6, 0.0070)), 0.009)
        if length > 0.9:
            d = smin(d, ball(q, (0.0085 * width, 0.0800, tip - 0.0085), 0.0052 * width), 0.008)
        ear = egg(q, (0.0775 * w, 0.094, -0.010), (0.0115, 0.0235 * self.ears, 0.0165 * self.ears), 0.0)
        ear = smax(ear, -egg(q, (0.088 * w, 0.096, -0.004), (0.008, 0.0145 * self.ears, 0.0085)), 0.006)
        return smin(d, ear, 0.008)

    def lip_depth(self):
        if self.lip is None:
            bare = lambda p: self.face_shape(p, True, False)
            self.lip = self.front(bare, 0, 0.056 - self.long * 0.55, 0.2), self.front(bare, 0.021 * self.wide, 0.058 - self.long * 0.55, 0.2)
        return self.lip

    def finger(self, i, z):
        """Middle of finger i of the open left hand, at height z."""
        y, splay, _, _ = FINGERS[i]
        reach = np.maximum(z - KNUCKLE, 0)
        return np.stack([0.0205 - 1.6 * reach ** 2, y + splay * (z - KNUCKLE), z], -1)

    def palm(self, p):
        d = slab(p, (0.0205, 0.0, -0.036), (0.0115, 0.034, 0.033), 0.0112)
        d = smin(d, limb(p, (0.013, 0.0, -0.100), (0.018, 0.0, -0.058), 0.0225, 0.0215), 0.02)
        # Pads at the thumb and the little finger, with a hollow between them.
        d = smin(d, limb(p, (0.012, 0.018, -0.056), (0.010, 0.024, -0.034), 0.0145, 0.0125), 0.012)
        d = smin(d, limb(p, (0.013, -0.022, -0.056), (0.014, -0.024, -0.026), 0.0115, 0.0105), 0.012)
        fingers = None
        for i, (y, splay, tip, r) in enumerate(FINGERS):
            at = [self.finger(i, np.float32(z)) for z in (KNUCKLE - 0.010, MIDDLE, LAST, LAST + tip)]
            f = chain(p, at, [r * 1.02, r * 0.97, r * 0.90, r * 0.80], 0.002)
            f = smin(f, ball(p, at[1] + v(0.0016, 0, 0), r * 0.99), 0.004)
            fingers = f if fingers is None else np.minimum(fingers, f)
        d = smin(d, fingers, 0.007)
        base, knuckle, tip = THUMB
        bend = knuckle + (tip - knuckle) * 0.52 + v(0.0012, 0.0015, 0)
        return smin(d, chain(p, [base, knuckle, bend, tip], [0.0145, 0.0118, 0.0108, 0.0088], 0.004), 0.010)

    def finger_weights(self, p, w, side):
        """Hands over the hand's share of w to the finger joints. p is in the left hand's space."""
        hand = w[:, B['hand' + side]].copy()
        base, knuckle, tip = THUMB
        first, second = knuckle - base, tip - knuckle
        near = np.minimum(limb(p, base, knuckle, 0.0145, 0.0118), limb(p, knuckle, tip, 0.0118, 0.0088))
        others = np.minimum.reduce([limb(p, self.finger(i, np.float32(KNUCKLE)), self.finger(i, np.float32(LAST + t)), r, r * 0.8) for i, (_, _, t, r) in enumerate(FINGERS)])
        u1 = (p - base) @ first / (first @ first)
        u2 = (p - knuckle) @ second / np.linalg.norm(second)
        thumb = step(0.013, 0.001, near) * step(-0.25, 0.55, u1) * step(-0.006, 0.006, others - near)
        t2 = step(-0.010, 0.010, u2)
        z = p[:, 2]
        flex = step(KNUCKLE - 0.009, KNUCKLE + 0.008, z) * (1 - thumb)
        mid = step(MIDDLE - 0.0065, MIDDLE + 0.0065, z)
        last = step(LAST - 0.0055, LAST + 0.0055, z)
        line = (self.finger(0, z)[:, 1] + self.finger(1, z)[:, 1]) / 2
        index = step(-0.0016, 0.0016, p[:, 1] - line)
        w[:, B['hand' + side]] = hand * (1 - thumb) * (1 - flex)
        w[:, B['thumb1' + side]] = hand * thumb * (1 - t2)
        w[:, B['thumb2' + side]] = hand * thumb * t2
        for part, share in (('index', index), ('rest', 1 - index)):
            w[:, B[part + '1' + side]] = hand * flex * share * (1 - mid)
            w[:, B[part + '2' + side]] = hand * flex * share * mid * (1 - last)
            w[:, B[part + '3' + side]] = hand * flex * share * mid * last
        return w

    def hand_frame(self):
        """Bind frame of the left hand: rows are its x, y and z axes."""
        z = ARM
        y = v(0, 0, 1) - z * z[2]
        y /= np.linalg.norm(y)
        return np.stack([np.cross(y, z), y, z]), self.W + z * GRIP

    def make_hands(self):
        axes, at = self.hand_frame()
        pos, nor, tri = surface(self.palm, (-0.030, -0.050, -0.112), (0.044, 0.086, 0.092), 0.0021, 2300)
        for side, flip in (('L', 1), ('R', -1)):
            def weigh(q, side=side, flip=flip):
                w = np.zeros((len(q), len(BONES)), F)
                local = (q * v(flip, 1, 1) - at) @ axes.T
                hand = step(-0.100, -0.066, local[:, 2])
                w[:, B['hand' + side]], w[:, B['turn' + side]] = hand, 1 - hand
                return self.finger_weights(local, w, side)
            turn = tri if flip > 0 else tri[:, ::-1]
            self.add(((pos @ axes + at) * v(flip, 1, 1), (nor @ axes) * v(flip, 1, 1), turn.copy()), self.skin, SKIN, 0.08, weigh)

    def forearms(self, p):
        q = mirror(p)
        a = 0.5 + 0.5 * self.arm
        return chain(q, [self.S + ARM * 0.12, self.E, self.E + ARM * 0.08, self.W + ARM * 0.004], [0.044 * a, 0.036 * a, 0.038 * a, 0.0232], 0.01)

    # ---- weights ------------------------------------------------------
    def weigh(self, p, loose=0.0):
        """Bone weights for the body and clothes, from where a point sits."""
        w = np.zeros((len(p), len(BONES)), F)
        y = p[:, 1]
        chest = step(1.05, 1.19, y)
        spine = step(0.90, 1.02, y) * (1 - chest)
        hips = 1 - step(0.90, 1.02, y)
        neck = step(1.355, 1.405, y)
        thigh = 1 - step(HIP - 0.075, HIP + 0.045, y)
        shin = 1 - step(HIP - THIGH - 0.045, HIP - THIGH + 0.045, y)
        foot = 1 - step(ANKLE - 0.005, ANKLE + 0.03, y)
        spread = 0.02 + loose
        left = step(-spread, spread, p[:, 0])
        w[:, B['chest']] = chest * (1 - neck)
        w[:, B['neck']] = chest * neck
        w[:, B['spine']] = spine
        w[:, B['hips']] = hips * (1 - thigh)
        for side, share in (('L', left), ('R', 1 - left)):
            w[:, B['thigh' + side]] = hips * thigh * (1 - shin) * share
            w[:, B['shin' + side]] = hips * thigh * shin * (1 - foot) * share
            w[:, B['foot' + side]] = hips * thigh * shin * foot * share
        u, r = self.along(p)
        # The arm takes over where a point is closer to it than to the trunk.
        beside = self.torso(p) - (r - 0.043)
        a = step(-0.035, 0.050, u) * step(-0.020, 0.016, beside)
        a = np.maximum(a, step(0.16, 0.20, u) * step(-0.05, -0.01, beside))
        twist = step(0.03, 0.20, u)
        bent, straight = step(UPPER - 0.040, UPPER, u), step(UPPER, UPPER + 0.040, u)
        turn = np.clip((u - UPPER - 0.03) / (FORE - 0.05), 0, 1)
        hand = step(UPPER + FORE - 0.022, UPPER + FORE + 0.012, u)
        w *= (1 - a)[:, None]
        for side, pick in (('L', p[:, 0] > 0), ('R', p[:, 0] <= 0)):
            on = a * pick
            w[:, B['swing' + side]] += on * (1 - twist)
            w[:, B['arm' + side]] += on * twist * (1 - bent)
            w[:, B['elbow' + side]] += on * bent * (1 - straight)
            w[:, B['fore' + side]] += on * straight * (1 - turn)
            w[:, B['turn' + side]] += on * straight * turn * (1 - hand)
            w[:, B['hand' + side]] += on * hand
        return w

    def fixed(self, p, bone):
        w = np.zeros((len(p), len(BONES)), F)
        w[:, B[bone]] = 1
        return w

    def head_weight(self, p):
        """p in body space: neck skin eases into the head, long hair into the tail."""
        w = np.zeros((len(p), len(BONES)), F)
        h = step(NECK - 0.005, NECK + 0.045, p[:, 1])
        n = step(NECK - 0.07, NECK - 0.01, p[:, 1]) * (1 - h)
        w[:, B['head']], w[:, B['neck']], w[:, B['chest']] = h, n, 1 - h - n
        return w

    def tail_weight(self, p):
        w = np.zeros((len(p), len(BONES)), F)
        t = 1 - step(NECK - 0.02, NECK + 0.075, p[:, 1])
        w[:, B['tail']], w[:, B['head']] = t, 1 - t
        return w

    # ---- assembling ---------------------------------------------------
    def add(self, made, color, kind=PLAIN, gloss=0.0, weight=None, shade=None):
        pos, nor, tri = made
        w = weight(pos) if callable(weight) else self.fixed(pos, weight or 'head')
        tone = np.tile(rgb(color), (len(pos), 1))
        if shade is not None:
            tone = shade(pos, tone)
        self.parts.append(dict(pos=pos, nor=nor, tri=tri, tone=tone, kind=kind, gloss=gloss, w=w))

    def in_head(self, f):
        o = v(0, NECK, -0.008 - 0.01 * self.stoop)
        return lambda p: f((p - o) / self.H) * self.H

    def head_point(self, *c):
        return v(*c) * self.H + v(0, NECK, -0.008 - 0.01 * self.stoop)

    def front(self, f, x, y, start=0.4):
        """Depth of the surface of f, seen from the front."""
        z = np.full(1, start, F)
        for _ in range(200):
            d = f(np.array([[x, y, z[0]]], F))
            if d[0] < 0.0002:
                break
            z -= d * 0.9
        return float(z[0])

    def base(self):
        """Skin, face and eyes."""
        head = self.in_head(self.face_shape)
        tone = rgb(self.skin)

        def flush(p, c):
            q = mirror(p - self.head_point(0, 0, 0)) / self.H
            tip = 0.0800 + 0.0135 * self.nose[0]
            warm = 0.17 * np.exp(-(np.linalg.norm((q - v(0, 0.0815, tip + 0.004)) / v(0.012, 0.009, 0.012), axis=1) ** 2))
            warm = np.maximum(warm, 0.38 * (np.abs(q[:, 0]) > 0.0765 * self.face))
            c = c * (1 - warm[:, None]) + tone * v(1.04, 0.70, 0.64) * warm[:, None]
            jaw = self.look.get('stubble', 0) * step(0.076, 0.050, q[:, 1]) * step(0.0, 0.03, q[:, 2])
            return c * (1 - jaw[:, None] * 0.34) + rgb(self.hair) * jaw[:, None] * 0.34

        o = self.head_point(0, 0, 0)
        self.add(surface(head, o + v(-0.1, -0.115, -0.115) * self.H, o + v(0.1, 0.235, 0.13) * self.H, 0.0032, 5200), self.skin, SKIN, 0.0, self.head_weight, flush)
        self.parts[-1]['face'] = True
        if self.sleeve != 'cape':
            shirt = self.shirt if self.look.get('top') is not None else None
            x = self.W[0] + 0.12
            arms = self.forearms
            if self.sleeve in ('long', 'wide'):
                start = UPPER + FORE - (0.045 if self.sleeve == 'long' else 0.10)
                arms = lambda p: smax(self.forearms(p), start - self.along(p)[0], 0.002)
            r = [self.S[0] + (0.06 if self.sleeve == 'short' else 0.14), 0.80]
            self.add(self.sides(lambda p: arms(p), (r[0], 0.78, -0.09), (x + 0.02, 1.30, 0.17), 0.0052, 900, shirt, self.elbow), self.skin, SKIN, 0.08, self.weigh)
            self.make_hands()

    def sides(self, f, lo, hi, h, target, hidden=None, bend=None):
        """Mesh the left and right boxes separately, to skip the empty middle."""
        a = surface(f, lo, hi, h, target // 2, hidden, bend)
        b = surface(f, (-hi[0], lo[1], lo[2]), (-lo[0], hi[1], hi[2]), h, target // 2, hidden, bend)
        return np.concatenate([a[0], b[0]]), np.concatenate([a[1], b[1]]), np.concatenate([a[2], b[2] + len(a[0])])

    def brows(self, thick=1.0, tilt=0.0, color=None, lift=0.0):
        self.brow_look = (thick, tilt, color, lift)

    def paint(self):
        """What the website needs to draw this face: sizes in head space, colours from 0 to 1."""
        L = self.look
        thick, tilt, color, lift = self.brow_look
        r = lambda *a: [round(float(x), 5) for x in a]
        hair = rgb(color or self.hair)
        ink = np.minimum(rgb(self.hair) * 0.42, v(0.30, 0.20, 0.16)) * 0.6 + v(0.13, 0.075, 0.06) * 0.6
        height = 0.0142 * self.eye * (0.62 + 0.66 * self.lid)
        return dict(
            size=self.H,
            eye=r(0.0322 * self.gap, 0.0985, 0.0142 * (0.35 + 0.65 * self.eye), height),
            lid=r(self.tilt * 0.8, 0.75 + 0.55 * self.lash, 0.0094 * (0.4 + 0.6 * self.eye) * L.get('iris', 1.0), self.age),
            brow=r(0.0215 * (0.5 + 0.5 * self.eye) + lift, 0.0021 * thick, tilt * 0.12, L.get('freckles', 0.0)),
            mouth=r(0.0530 - self.long * 0.55, 0.0165 * self.wide, 0.25 + 0.75 * self.smile, self.grin),
            nose=r(0.0755, 0.0050 * (0.4 + 0.6 * self.nose[1]), L.get('rouge', 0.0), self.blush),
            iris=r(*rgb(L.get('eyes', 0x4A2C1C))), ink=r(*ink), hair=r(*np.minimum(hair * 0.85, 0.8)),
        )

    # ---- clothes ------------------------------------------------------
    def top_layer(self, color, kind=CLOTH, target=2500, hem=0.84, ease=0.010, shade=None, gloss=0.0):
        f = lambda p: self.shirt(p, ease, hem)
        x = self.W[0] + 0.03 if self.sleeve in ('long', 'wide') else self.E[0] + 0.09
        self.look['top'] = f
        self.add(surface(f, (-x, hem - 0.02, -0.19 - self.belly * 0.2), (x, 1.44, 0.20 + self.belly), 0.0078, target, None, self.elbow), color, kind, gloss, self.weigh, shade)
        self.shirt_part = len(self.parts) - 1
        # A ribbed band finishes the neckline.
        ring = []
        for a in np.linspace(0, 2 * np.pi, 26, endpoint=False):
            r = self.neck + 0.0365
            x, z = r * np.sin(a), r * np.cos(a) - 0.012
            ring.append((x, self.above(x, z, ease) - 0.003, z))
        self.band = len(self.parts)
        self.add(tube(ring, 0.0085, 7, True), color, CLOTH, gloss, 'chest', lambda p, t: t * 0.9)

    def above(self, x, z, ease=0.0):
        """Height of the shoulders at a point, seen from above."""
        ys = np.linspace(1.42, 1.24, 120)
        d = self.torso(np.stack([np.full(120, x), ys, np.full(120, z)], 1).astype(F), ease)
        return float(ys[np.argmax(d < 0)])

    def tuck(self, *covers, margin=-0.004):
        """Drop the parts of the shirt that lie well under another layer."""
        part = self.parts[self.shirt_part]
        d = np.minimum.reduce([f(part['pos']) for f in covers])
        part['tri'] = part['tri'][~(d[part['tri']] < margin).all(1)]

    def bottoms(self, color, kind=CLOTH, wide=1.0, cuff=0.048, target=1300, end=ANKLE + 0.01):
        f = lambda p: self.legs(p, wide, cuff, end)
        self.add(surface(f, (-0.24, end - 0.02, -0.17), (0.24, 1.0, 0.17), 0.0085, target, self.look.get('top')), color, kind, 0.0, self.weigh)

    def footwear(self, color, sole=0x2A211D, **kw):
        f = lambda p: self.shoes(p, **kw)
        self.add(self.sides(f, (0.02, -0.01, -0.10), (0.16, 0.20, 0.19), 0.0052, 700), color, PLAIN, 0.28,
                 lambda p: self.fixed_pair(p), lambda p, t: np.where((p[:, 1] < 0.0215)[:, None], rgb(sole), t))

    def fixed_pair(self, p):
        w = np.zeros((len(p), len(BONES)), F)
        w[:, B['footL']] = p[:, 0] > 0
        w[:, B['footR']] = p[:, 0] <= 0
        return w

    def shell(self, region, color, ease=0.018, kind=CLOTH, gloss=0.0, target=1200, lo=(-0.26, 0.4, -0.2), hi=(0.26, 1.42, 0.36), h=0.0075, over=None, loose=0.0, flare=0.0, shade=None):
        """A layer over the clothes, kept where region(p) is negative."""
        inner = over or self.look['top']

        def f(p):
            d = self.torso(p) if flare else np.minimum(self.torso(p), self.legs(p))
            if flare:
                # Hangs straight from the waist rather than wrapping each leg.
                y = np.minimum(p[:, 1], 0.95)
                hw, hh, hd = self.hips
                g = 1 + flare * np.clip(0.95 - y, 0, 1)
                hang = np.sqrt((p[:, 0] / ((hw + 0.006) * g)) ** 2 + ((p[:, 2]) / ((hd + 0.006 + self.belly * 0.6) * g)) ** 2 + 1e-9)
                hang = (hang - 1) * (hd * g) + 0.0035 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 13 + 8 * y) * np.clip((0.95 - y) * 4, 0, 1)
                t = step(1.05, 0.88, p[:, 1])
                d = np.minimum(d * (1 - t) + hang * t, d + 0.03 * t)
            return smax(d - ease, region(p), 0.006)

        hide = lambda p: np.maximum(inner(p), -0.02 + 0 * p[:, 0]) if inner else None
        self.add(surface(f, lo, hi, h, target, hide), color, kind, gloss, lambda p: self.weigh(p, loose), shade)
        return f

    def apron(self, color, bib=True, length=0.52, wide=0.62, kind=CLOTH, ties=None, wrap=False, gloss=0.0, pocket=True):
        bib_half = 0.098

        def region(p):
            low = p[:, 1] - (1.245 if bib else 0.985)
            up = length - p[:, 1]
            half = bib_half + (0.2 - bib_half) * step(1.09, 0.985, p[:, 1])
            side = np.abs(p[:, 0]) - (half if not wrap else np.where(p[:, 1] > 1.03, half, 0.5))
            back = (0.012 if not wrap else -0.075) - p[:, 2]
            return np.maximum(np.maximum(low, up), np.maximum(side, back))

        f = self.shell(region, color, 0.0185 + 0.12 * self.belly, kind, gloss, 1300, (-0.27, length - 0.02, -0.2), (0.27, 1.27, 0.3 + self.belly), loose=0.06, flare=0.22)
        strap = ties or color
        if bib:
            for s in (1, -1):
                pts = [(s * 0.088, 1.236, self.front(f, s * 0.088, 1.236) + 0.001)]
                top = self.look['top']
                for t, y in ((0.35, 1.262), (0.7, 1.288)):
                    x = 0.088 + (self.neck + 0.047 - 0.088) * t
                    pts.append((s * x, y, self.front(top, s * x, y) + 0.006))
                for x, z in ((self.neck + 0.047, 0.012), (self.neck + 0.047, -0.03), (self.neck + 0.040, -0.062)):
                    pts.append((s * x, self.above(x, z, 0.010) + 0.004, z))
                self.add(tube(pts, 0.0062, 6), strap, CLOTH, 0, self.weigh)
        # Waist tie, knotted at the front.
        ring = []
        for i in range(24):
            a = 2 * np.pi * i / 24
            q = self.reach(lambda p: np.minimum(self.torso(p, 0.0215), f(p) - 0.002), v(0, 0.985, 0), v(np.sin(a), 0, np.cos(a)))
            ring.append(q)
        self.add(tube(ring, 0.0062, 6, True), strap, CLOTH, 0, self.weigh)
        z = self.front(f, 0.03, 0.985)
        for s in (1, -1):
            self.add(tube([(0.03, 0.985, z + 0.006), (0.03 + s * 0.022, 0.955, z + 0.012), (0.03 + s * 0.026, 0.90, z + 0.009)], [0.007, 0.006, 0.004], 6), strap, CLOTH, 0, self.weigh)
        if pocket:
            edge = lambda p: np.maximum(np.maximum(np.abs(p[:, 0] + 0.01) - 0.082, np.abs(p[:, 1] - 0.83) - 0.052), -p[:, 2] + 0.05)
            g = lambda p: smax(f(p) - 0.0045, edge(p), 0.004)
            self.add(surface(g, (-0.11, 0.76, 0.05), (0.09, 0.90, 0.32 + self.belly), 0.006, 260, f), int(color), kind, gloss, lambda p: self.weigh(p, 0.06), lambda p, t: t * 0.86)
        return f

    def reach(self, f, c, d):
        t = 0.32
        for _ in range(200):
            gap = float(f((c + d * t)[None].astype(F))[0])
            if gap < 0.0002:
                break
            t -= gap * 0.9
        return c + d * t

    def buttons(self, color, ys, x=0.0, over=None, r=0.0062):
        f = over or self.look['top']
        for y in ys:
            self.add(blob((x, y, self.front(f, x, y)), (r, r, 0.0032), 4, 8), color, PLAIN, 0.5, self.weigh)

    def collar(self, color, kind=CLOTH, open_=0.022, height=0.030):
        self.parts[self.band]['tri'] = self.parts[self.band]['tri'][:0]
        def f(p):
            q = p - v(0, 1.376, -0.010)
            r = np.sqrt(q[:, 0] ** 2 + (q[:, 2] * 0.95) ** 2)
            y = q[:, 1] + np.clip(q[:, 2], 0, 1) * 0.55
            d = np.abs(r - (self.neck + 0.0155) + 0.95 * y) * 0.75 - 0.0054
            d = smax(d, np.maximum(y - height * 0.55, -y - height * 1.15), 0.004)
            gap = open_ * np.clip((q[:, 1] + 0.05) / 0.05, 0.2, 1.4)
            return smax(d, np.where(q[:, 2] > 0, gap - np.abs(q[:, 0]), -1), 0.004)
        self.add(surface(f, (-0.13, 1.29, -0.13), (0.13, 1.42, 0.13), 0.0036, 760), color, kind, 0, self.weigh)

    # ---- hair ---------------------------------------------------------
    def scalp(self, thick=0.011, line=0.150, nape=0.045, side=0.0, strands=0.0022, freq=26, front=0.0):
        """Hair that follows the skull, cut back from the face and ears."""
        def f(p):
            q = mirror(p)
            d = egg(p, (0, 0.128 + front * 0.2, -0.016), (0.0745 * self.face + thick, 0.090 + thick * 1.2, 0.093 + thick))
            a = np.arctan2(p[:, 0], p[:, 1] - 0.06)
            d = d - 0.35 * strands * np.sin(a * freq * 0.5 + 9 * p[:, 2] / 0.1) * step(0.10, 0.17, p[:, 1])
            face = egg(p, (0, line - 0.083, 0.105), (0.074 * self.face, 0.083, 0.085))
            d = smax(d, -face, 0.008)
            ear = egg(q, (0.082 * self.face, 0.085 - side, 0.010), (0.03, 0.046, 0.040))
            d = smax(d, -ear, 0.008)
            return smax(d, nape - p[:, 1] - 0.6 * np.clip(p[:, 2], 0, 1), 0.01)
        return f

    def hairdo(self, f, target=1900, color=None, lo=(-0.15, -0.02, -0.17), hi=(0.15, 0.30, 0.14), h=0.0042, weight=None, kind=HAIR, gloss=0.16, shade=None):
        o = self.head_point(0, 0, 0)
        head = self.in_head(self.face_shape)
        g = self.in_head(f)
        if kind != PLAIN and hi[2] > 0.09:
            self.hair_shapes.append(g)
        self.add(surface(g, o + v(*lo) * self.H, o + v(*hi) * self.H, h * 0.9, int(target * 2.1), head), self.hair if color is None else color, kind, gloss, weight or 'head', shade)
        self.parts[-1]['own'] = g

    def locks(self, strands, k=0.004):
        """Tapered locks of hair, each a list of points with a thickness; drawn like cut paper, not strands."""
        def f(p):
            out = None
            for points, r in strands:
                n = len(points)
                d = chain(p, points, [r * (1 - (i / (n - 1)) ** 1.7 * 0.93) for i in range(n)], 0.002)
                out = d if out is None else smin(out, d, k)
            return out
        return f

    def lock(self, a, end, r=0.024, out=0.0, flick=0.0, part=0.0, turn=0.0, crown=-0.022):
        """One big lock, combed from the crown over the skull towards the angle a (0 is the front, + the left)."""
        size = v(0.0758 * self.face + out, 0.091 * self.crown + out, 0.0925 + out)
        c = v(0, 0.129, -0.015)
        at = lambda th, a: c + size * v(np.sin(th) * np.sin(a), np.cos(th), np.sin(th) * np.cos(a))
        root = c + v(part, size[1] * 0.99, crown)
        pts, last = [root], 1.62
        if end > c[1] - 0.01:
            last = np.arccos(np.clip((end - c[1]) / size[1], -0.2, 0.98))
        for t in (0.28, 0.52, 0.76, 1.0):
            th = 0.25 + (last - 0.25) * t
            p = at(th, a + turn * t * t)
            pts.append(p + (root - p) * (1 - t) ** 2 * 0.35)
        if end <= c[1] - 0.01:
            foot = pts[-1]
            away = v(np.sin(a), 0, np.cos(a))
            for t in (0.5, 1.0):
                pts.append(v(foot[0], foot[1] + (end - foot[1]) * t, foot[2]) + away * (flick * t * t) + v(np.cos(a), 0, -np.sin(a)) * turn * 0.05 * t)
        else:
            pts[-1] = pts[-1] + v(np.sin(a), 0, np.cos(a)) * (0.004 + flick)
        n = len(pts)
        shape = [0.55, 0.84, 1.0, 1.0, 0.98, 0.72, 0.06] if n > 5 else [0.58, 0.88, 0.96, 0.62, 0.04]
        return pts, [r * k for k in shape[:n]]

    def mop(self, locks, k=0.0014, cap=None, blend=0.002):
        """Joins locks into one head of hair, with clean creases between them."""
        made = [self.lock(**one) for one in locks]
        def f(p):
            out = None
            for pts, r in made:
                d = chain(p, pts, r, 0.003)
                out = d if out is None else smin(out, d, k)
            return smin(out, cap(p), blend) if cap else out
        return f

    def ring(self, start, stop, count, end, seed=1, r=0.024, **more):
        """Locks spread evenly between two angles. `end` may be a height or a function of the angle."""
        rng = np.random.default_rng(seed)
        out = []
        for a in np.linspace(start, stop, count):
            y = end(a) if callable(end) else end
            out.append(dict(a=a + rng.uniform(-0.06, 0.06), end=y + rng.uniform(-0.007, 0.007), r=r * rng.uniform(0.9, 1.1), **more))
        return out

    def bangs(self, tips, reach=1.06, gap=0.026, sweep=0.0, thick=0.0125, part=None):
        """A fringe cut like paper: one layer over the forehead with a pointed lower edge.
        `tips` lists (angle, height) of each point; `sweep` leans the points to one side,
        and `part` opens the hair at one (angle, height), with the points falling away from it."""
        tips = sorted(tips)
        angles = [t[0] for t in tips]
        mids = [-reach] + [(a + b) / 2 - sweep * 0.5 * (b - a) for a, b in zip(angles, angles[1:])] + [reach]
        tops = [max(tips[0][1], 0.10)] + [max(a[1], b[1]) + gap for a, b in zip(tips, tips[1:])] + [max(tips[-1][1], 0.10)]
        if part:
            lean = lambda i: -abs(sweep) if (angles[i - 1] + angles[i]) / 2 > part[0] else abs(sweep)
            for i in range(1, len(angles)):
                mids[i] = (angles[i - 1] + angles[i]) / 2 + lean(i) * 0.5 * (angles[i] - angles[i - 1])
            middle = min(range(1, len(angles)), key=lambda i: abs((angles[i - 1] + angles[i]) / 2 - part[0]))
            mids[middle], tops[middle] = part
        xs, ys = [], []
        for i, (a, y) in enumerate(tips):
            xs += [mids[i], a]
            ys += [tops[i], y]
        xs.append(mids[-1])
        ys.append(tops[-1])
        size = v(0.0758 * self.face, 0.091 * self.crown, 0.0925) + thick
        c = v(0, 0.129, -0.015)
        def f(p):
            q = p - c
            a = np.arctan2(q[:, 0], q[:, 2])
            up = np.clip((p[:, 1] - 0.13) / 0.08, 0, 1)
            # Creases run up from the gaps and fade out towards the crown.
            crease = np.min([np.abs(a - m) for m in mids[1:-1]], axis=0)
            d = (np.linalg.norm(q / size, axis=1) - 1) * size.min() * 1.05 + 0.0042 * np.exp(-(crease / 0.05) ** 2) * (1 - up)
            line = np.interp(a, xs, ys)
            slope = np.abs(np.interp(a + 0.01, xs, ys) - np.interp(a - 0.01, xs, ys)) / 0.02 / 0.09
            d = smax(d, (line - p[:, 1]) / np.sqrt(1 + slope ** 2), 0.0012)
            return smax(d, (np.abs(a) - reach) * 0.09, 0.002)
        return f

    def fringe(self, xs, low, r=0.013, part=0.0, top=0.212, out=0.004, side=0.0):
        """Bangs: locks that fall from the crown over the forehead and end in points."""
        w = self.face
        strands = []
        for x, y in zip(xs, low):
            z = 0.092 * np.sqrt(max(0.05, 1 - (x / 0.082 / w) ** 2)) - 0.014
            root = part + (x - part) * 0.35
            strands.append(([(root, top, 0.030), (part + (x - part) * 0.78, 0.184, z * 0.80 + 0.012), (x, (0.184 + y) / 2, z + 0.007 + out), (x + side, y, z + 0.004 + out)], r))
        return self.locks(strands)

    def beard(self, size=1.0, low=0.0, color=None, line=0.072, target=900):
        def f(p):
            q = mirror(p)
            d = self.face_shape(p, False) - 0.0085 * size - 0.0014 * np.sin(q[:, 0] * 420 + p[:, 1] * 90)
            if low:
                d = smin(d, limb(p, (0, 0.035, 0.05), (0, 0.030 - low, 0.052), 0.034, 0.014), 0.02)
            top = p[:, 1] - line - 0.55 * np.clip(q[:, 0] - 0.030, 0, 1) - 0.25 * np.clip(0.03 - p[:, 2], 0, 1)
            d = smax(d, top, 0.006)
            d = smax(d, -0.004 - p[:, 2] + 0.0, 0.01)
            d = smax(d, 0.008 - low - p[:, 1], 0.012)
            return smax(d, -egg(p, (0, 0.0545, 0.092), (0.0172, 0.0070, 0.03)), 0.004)
        self.hairdo(f, target, color, (-0.1, -0.06 - low, -0.02), (0.1, 0.13, 0.13), 0.0036)

    def moustache(self, width=0.026, drop=0.006, thick=0.0085, curl=0.0, color=None):
        def f(p):
            q = mirror(p)
            # Two soft wings combed out from under the nose, full in the middle and fine at the tips.
            z = self.lip_depth()[0]
            y = -self.long * 0.4
            pts = [(0.0015, 0.0722 + y, z + 0.0022), (width * 0.42, 0.0706 + y, z + 0.0016), (width * 0.80, 0.0676 - drop * 0.6 + y, z - 0.0040), (width * 1.12, 0.0662 - drop + curl * 0.55 + y, z - 0.0115)]
            r = [thick * 0.50, thick * 0.74, thick * 0.50, thick * 0.14]
            return chain(q, pts, r, 0.004)
        self.hairdo(f, 760, color, (-0.055, 0.03, 0.05), (0.055, 0.095, 0.115), 0.0016)

    def glasses(self, color=0x2B2320, r=0.0205, square=False):
        for s in (1, -1):
            c = v(s * self.at_eye[0] * 1.03, self.at_eye[1] - 0.001, 0.0880)
            pts = []
            for i in range(20):
                a = 2 * np.pi * i / 20
                x, y = np.cos(a), np.sin(a)
                if square:
                    m = max(abs(x), abs(y)) ** 0.6
                    x, y = x / m, y / m * 0.8
                pts.append(self.head_point(*(c + v(x * r, y * r, -abs(x) * 0.004 + 0.007 * max(0, -x * s) * max(0, 0.6 - y)))))
            self.add(tube(pts, 0.0017, 5, True), color, PLAIN, 0.6)
            self.add(tube([self.head_point(s * (self.at_eye[0] * 1.03 + r), 0.102, 0.082), self.head_point(s * 0.079 * self.face, 0.110, 0.045), self.head_point(s * 0.081 * self.face, 0.108, -0.01)], 0.0015, 5), color, PLAIN, 0.6)
        self.add(tube([self.head_point(x * (self.at_eye[0] * 1.03 - r * 0.93), 0.101 + 0.002 * (1 - abs(x)), 0.0885 + 0.003 * (1 - abs(x))) for x in (-1, 0, 1)], 0.0016, 5), color, PLAIN, 0.6)

    def umbrella(self, color, trim, size=0.46, high=0.60, stick=0x6B4528):
        """Held in the right fist. It follows its own bone, so the website can open and close it."""
        axes, at = self.hand_frame()
        # The stick lies across the palm as src/staff.js holds a tool, 0.6 radians off the thumb.
        y = v(0, np.cos(0.6), np.sin(0.6))
        frame = np.stack([v(1, 0, 0), y, np.cross(v(1, 0, 0), y)])
        put = lambda q: ((np.asarray(q, F) @ frame + v(-0.006, 0, 0)) @ axes + at) * v(-1, 1, 1)
        spin = lambda q: (np.asarray(q, F) @ frame @ axes) * v(-1, 1, 1)
        def place(made, tint, gloss=0.0, kind=PLAIN, shade=None):
            pos, nor, tri = made
            self.add(outward(put(pos), spin(nor), np.array(tri, np.int32)), tint, kind, gloss, 'prop', shade)
        rings, ribs, per = 9, 8, 6
        n = ribs * per
        def canopy(inset):
            pos = []
            for i in range(rings + 1):
                t = i / rings
                for j in range(n):
                    a = 2 * np.pi * j / n
                    # Cloth is tight on the ribs and dips between them, most of all at the hem.
                    dip = 0.5 - 0.5 * np.cos(2 * np.pi * j / per)
                    r = size * np.sin(t * 1.32) / np.sin(1.32) * (1 - 0.055 * dip * t) - inset * t
                    pos.append((r * np.sin(a), high - size * 0.52 * (1 - np.cos(t * 1.32)) / (1 - np.cos(1.32)) + 0.030 * dip * t ** 3 - inset, r * np.cos(a)))
            pos = np.array(pos, F)
            tri = []
            for i in range(rings):
                for j in range(n):
                    a, b = i * n + j, i * n + (j + 1) % n
                    tri += [(a, a + n, b), (b, a + n, b + n)]
            tri = np.array(tri, np.int32)
            nor = np.zeros_like(pos)
            flat = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
            for k in range(3):
                np.add.at(nor, tri[:, k], flat)
            nor[:n] = v(0, 1, 0)
            nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9
            return pos, nor * np.sign((nor * (pos - v(0, high - size, 0))).sum(1, keepdims=True) + 1e-9), tri
        hem = np.repeat(np.arange(rings + 1) >= rings, n)[:, None]
        place(canopy(0.0), color, 0.1, CLOTH, lambda p, t: np.where(hem, rgb(trim), t))
        pos, nor, tri = canopy(0.004)
        place((pos, -nor, tri), number_of(rgb(color) * 0.62), 0.0, CLOTH)
        place(tube([(0, -0.10, 0), (0, high + 0.045, 0)], 0.0058, 7), stick, 0.3)
        hook = [(0, -0.10, 0), (0, -0.125, 0.004), (0, -0.140, 0.020), (0, -0.132, 0.038), (0, -0.115, 0.042)]
        place(tube(hook, 0.0082, 7), stick, 0.4)
        for j in range(ribs):
            a = 2 * np.pi * j / ribs
            tip = v(size * np.sin(a), high - size * 0.52, size * np.cos(a))
            place(blob(tip, (0.006, 0.006, 0.006), 4, 6), 0xE8DDC4, 0.4)

    # ---- output -------------------------------------------------------
    def finish(self):
        """Join the parts and bake soft contact shade into them."""
        whole = [self.in_head(lambda p: self.face_shape(p, False))]
        if self.look.get('top'):
            whole += [self.look['top'], self.legs]
        solid = lambda p: np.minimum.reduce([f(p) for f in whole])
        for part in self.parts:
            p, n = part['pos'], part['nor']
            shade = np.zeros(len(p), F)
            for h, k in ((0.012, 0.25), (0.03, 0.3), (0.07, 0.3), (0.13, 0.2)):
                shade += k * np.clip((h - solid(p + n * h)) / h - 0.12, 0, 1)
            part['ao'] = np.clip(1 - shade * 0.95, 0.25, 1)
            if 'own' in part:
                crease = sum(k * np.clip((h - part['own'](p + n * h)) / h, 0, 1) for h, k in ((0.010, 0.5), (0.022, 0.5)))
                part['ao'] = np.minimum(part['ao'], np.clip(1.06 - crease * 0.85, 0.3, 1))
            if part.get('face') and self.hair_shapes:
                # The fringe throws a soft shadow on the brow.
                up = v(-0.22, 0.70, 0.68)
                over = np.minimum.reduce([np.minimum(g(p + up * 0.012), g(p + up * 0.026)) for g in self.hair_shapes])
                part['ao'] = np.minimum(part['ao'], 1 - 0.55 * step(0.004, -0.004, over))
        base, out = 0, {k: [] for k in ('pos', 'nor', 'tri', 'tone', 'kind', 'gloss', 'ao', 'w')}
        for part in self.parts:
            n = len(part['pos'])
            for k in ('pos', 'nor', 'tone', 'ao', 'w'):
                out[k].append(part[k])
            out['kind'].append(np.full(n, part['kind'], F))
            out['gloss'].append(np.full(n, part['gloss'], F))
            out['tri'].append(part['tri'] + base)
            base += n
        self.mesh = {k: np.concatenate(a) for k, a in out.items()}
        return self

    def rig(self):
        """Joint positions in the bind pose, read by the website."""
        axes, grip = self.hand_frame()
        flat = lambda a: [round(float(x), 5) for x in np.asarray(a).ravel()]
        return dict(
            size=self.size, hip=HIP, neck=flat((0, NECK, -0.008 - 0.01 * self.stoop)), shoulder=flat(self.S), elbow=flat(self.E), wrist=flat(self.W), grip=flat(grip),
            hand=flat(axes), eye=flat(self.at_eye * self.H), paint=self.paint(), leg=0.082 + max(0, self.hips[0] - 0.15) * 0.4, knee=HIP - THIGH, ankle=ANKLE,
        )


# Where each joint of the left hand turns, for the website.
FINGER_JOINTS = {
    'index': [[round(float(x), 5) for x in Person.finger(None, 0, np.float32(z))] for z in (KNUCKLE, MIDDLE, LAST, LAST + FINGERS[0][2])],
    'rest': [[round(float(x), 5) for x in Person.finger(None, 2, np.float32(z))] for z in (KNUCKLE, MIDDLE, LAST, LAST + FINGERS[2][2])],
    'thumb': [[round(float(x), 5) for x in at] for at in THUMB],
}


from cast import CAST  # noqa: E402


def to_blender(person, at=(0, 0, 0)):
    m = person.mesh
    pos = m['pos'] * person.size
    mesh = bpy.data.meshes.new(person.name)
    mesh.from_pydata(np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], 1).tolist(), [], m['tri'].tolist())
    lay = mesh.color_attributes.new('tone', 'FLOAT_COLOR', 'POINT')
    lin = np.where(m['tone'] <= 0.04045, m['tone'] / 12.92, ((m['tone'] + 0.055) / 1.055) ** 2.4) * (0.35 + 0.65 * m['ao'][:, None])
    lay.data.foreach_set('color', np.concatenate([lin, np.ones((len(lin), 1))], 1).astype(F).ravel())
    mesh.normals_split_custom_set_from_vertices(np.stack([m['nor'][:, 0], -m['nor'][:, 2], m['nor'][:, 1]], 1).tolist())
    obj = bpy.data.objects.new(person.name, mesh)
    obj.location = at
    bpy.context.scene.collection.objects.link(obj)
    mat = bpy.data.materials.get('people')
    if not mat:
        mat = bpy.data.materials.new('people')
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        color = nodes.new('ShaderNodeVertexColor')
        color.layer_name = 'tone'
        mat.node_tree.links.new(color.outputs[0], shader.inputs['Base Color'])
        shader.inputs['Roughness'].default_value = 0.7
    mesh.materials.append(mat)
    for name in BONES:
        i = B[name]
        group = obj.vertex_groups.new(name=name)
        for j in np.nonzero(m['w'][:, i] > 0.004)[0]:
            group.add([int(j)], float(m['w'][j, i]), 'REPLACE')
    return obj


def pack(people, path):
    """Header length, JSON header, then 16-bit positions, bytes and indices for everyone."""
    head, blob_, at = {'bones': BONES, 'grip': GRIP, 'fingers': FINGER_JOINTS, 'people': {}}, [], 0

    def push(a):
        nonlocal at
        raw = a.tobytes()
        raw += b'\0' * (-len(raw) % 4)
        start = at
        blob_.append(raw)
        at += len(raw)
        return start

    def planes(a, kind):
        # Neighbouring points are alike, so store the steps between them, one coordinate after another.
        a = np.asarray(a).astype(np.int64)
        steps = np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), np.int64))
        return push(steps.T.astype(kind, casting='unsafe'))

    for person in people:
        m = person.mesh
        # Points in the order the triangles use them.
        tri = m['tri'].reshape(-1)
        seen, first = np.unique(tri, return_index=True)
        rank = seen[np.argsort(first)]
        back = np.zeros(len(m['pos']), np.int64)
        back[rank] = np.arange(len(rank))
        tri = back[tri]
        assert len(rank) < 65536
        m = {k: a[rank] for k, a in m.items() if k != 'tri'}
        order = np.argsort(-m['w'], axis=1)[:, :4]
        w = np.take_along_axis(m['w'], order, 1)
        w = np.round(w / w.sum(1, keepdims=True) * 255).astype(np.int32)
        w[:, 0] += 255 - w.sum(1)
        order = np.where(w > 0, order, 0)
        surface_ = np.stack([m['kind'], np.round(m['gloss'] * 255), np.round(m['ao'] * 255)], 1)
        head['people'][person.name] = dict(
            rig=person.rig(), vertices=len(rank), indices=len(tri),
            position=planes(np.round(m['pos'] * 16000), np.int16),
            normal=planes(np.round(m['nor'] * 127), np.int8),
            tone=planes(np.round(np.clip(m['tone'], 0, 1) * 255), np.uint8),
            surface=planes(surface_, np.uint8), joints=planes(order, np.uint8), weights=planes(w, np.uint8),
            index=planes(tri[:, None], np.int16),
        )
    text = json.dumps(head, separators=(',', ':')).encode()
    text += b' ' * (-(len(text) + 4) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(gzip.compress(struct.pack('<I', len(text)) + text + b''.join(blob_), 9, mtime=0))
    print('PACKED', path, round(os.path.getsize(path) / 1024), 'KB')


def sheet(objects, path, zoom=None):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = (2000, 1100)
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('w')
    scene.world = world
    world.use_nodes = True
    back = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    back.inputs[0].default_value = (0.16, 0.10, 0.07, 1)
    back.inputs[1].default_value = 1.0
    span = (len(objects) - 1) * (0.9 if not zoom else 0.42)
    for x, y, z, e, c, s in ((-2, -3, 3.4, 170, (1, 0.8, 0.55), 1.2), (span + 2, -2.5, 2.4, 80, (0.7, 0.8, 1), 1.5), (span / 2, 2, 3, 120, (1, 0.7, 0.4), 1.5)):
        light = bpy.data.lights.new('l', 'AREA')
        light.energy, light.color, light.size = e * (1 + span * 0.25), c, s + span * 0.5
        o = bpy.data.objects.new('l', light)
        o.location = (x, y, z)
        scene.collection.objects.link(o)
        from mathutils import Vector
        o.rotation_euler = (Vector((span / 2, 0, 1)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c')
    cam.type = 'ORTHO'
    o = bpy.data.objects.new('c', cam)
    scene.collection.objects.link(o)
    scene.camera = o
    o.rotation_euler = (np.pi / 2, 0, 0)
    if zoom:
        cam.ortho_scale = max(span + 0.44, 0.44 * 2000 / 1100)
        o.location = (span / 2, -5, 1.5)
    else:
        cam.ortho_scale = max(span + 1.1, 1.95 * 2000 / 1100)
        o.location = (span / 2, -5, 0.88)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    option = lambda key: args[args.index(key) + 1] if key in args else None
    names = [a for i, a in enumerate(args) if not a.startswith('--') and not (i and args[i - 1].startswith('--'))]
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    people = []
    for name, build in CAST.items():
        if (names and name not in names) or option('--pack'):
            continue
        person = build(Person, name).finish()
        print('MADE', name, len(person.mesh['pos']), 'vertices', len(person.mesh['tri']), 'triangles')
        people.append(person)
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if option('--sheet'):
        zoom = '--faces' in args
        objects = []
        for i, person in enumerate(people):
            o = to_blender(person, (i * (0.42 if zoom else 0.9), 0, 0))
            o.rotation_euler = (0, 0, 0.45 if zoom and i % 2 else 0.12)
            objects.append(o)
        sheet(objects, option('--sheet'), zoom)
    if option('--save'):
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        for i, person in enumerate(people):
            to_blender(person, (i * 0.9, 0, 0))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(option('--save')))
    # Four processes can sculpt a share each into a folder, for --pack to join.
    if option('--part'):
        for person in people:
            np.savez(os.path.join(option('--part'), person.name + '.npz'), rig=json.dumps(person.rig()), **person.mesh)
    if option('--pack'):
        for name in CAST:
            data = np.load(os.path.join(option('--pack'), name + '.npz'))
            person = Person(name)
            person.mesh = {k: data[k] for k in data.files if k != 'rig'}
            person.rig = lambda rig=str(data['rig']): json.loads(rig)
            people.append(person)
        pack(people, os.path.join(root, 'public', 'models', 'people.bin.gz'))
    elif not names:
        pack(people, os.path.join(root, 'public', 'models', 'people.bin.gz'))
