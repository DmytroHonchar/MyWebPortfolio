import { type } from './paint.js';
import * as THREE from 'three';
import {
  bread,
  china,
  enamel,
  floral,
  floorY,
  glass,
  glow,
  leather,
  metal,
  mirror,
  plain,
  planks,
  plaster,
  roomDepth,
  spine,
  tiles,
  wood,
  woven,
} from './rooms.js';
import { staff } from './staff.js';
import { bookCat, lastBuns, stories } from './stories.js';

const steel = 0xb9b4ac;
const brass = 0xd99a3c;
const copper = 0xc8693a;
const iron = 0x2a2a30;
const walnut = 0x5a3524;
const oak = 0x9a6238;
const cream = 0xf1e2c6;
const leafGreen = 0x4d7440;
const right = Math.PI / 2;

// The furniture has its own sequence, so it doesn't rearrange the street plants.
let seed = 1;
const random = () => {
  seed = (Math.imul(seed, 48271) >>> 0) % 2147483647;
  return seed / 2147483647;
};
const vary = (value, amount) => value * (1 + (random() - 0.5) * 2 * amount);
const pick = (list) => list[Math.floor(random() * list.length)];
const spread = (count, from, to, draw) => {
  for (let i = 0; i < count; i++) draw(count > 1 ? from + ((to - from) * i) / (count - 1) : from, i);
};

/* Lights */

function pendant(r, x, y, z, { shade = 'shade', color = 0xe8822f, size = 0.25, power = 1.5, lit = 0.8 } = {}) {
  r.rod(iron, [x, y + size * 0.6, z], [x, 2.98, z], 0.009);
  r.turn('cylinder', iron, x, y + size * 0.62, z, 0.035, 0.07, metal);
  if (shade === 'globe') {
    r.ball(0xffdf9e, x, y, z, size * 0.62, size * 0.56, size * 0.62, glow);
    r.turn('cylinder', brass, x, y + size * 0.5, z, size * 0.28, 0.03, metal);
  } else {
    r.turn('shade', color, x, y, z, size, size * 0.72, { glow: lit });
    r.turn('cylinder', 0xffe2a4, x, y - 0.004, z, size * 0.94, 0.012, glow);
    r.ball(0xfff1c9, x, y - 0.015, z, size * 0.24, size * 0.26, size * 0.24, glow);
  }
  r.light(x, y - 0.12, z, power, size * 3.6);
}

function sconce(r, x, y, z = 0.17, power = 0) {
  r.turn('cylinder', brass, x, y - 0.13, 0.03, 0.045, 0.02, metal, right);
  r.rod(brass, [x, y - 0.13, 0.02], [x, y - 0.13, z], 0.013, metal);
  r.turn('cylinder', brass, x, y - 0.14, z, 0.045, 0.04, metal);
  r.ball(0xffd993, x, y, z, 0.1, 0.1, 0.1, glow);
  if (power) r.light(x, y, z + 0.1, power, 0.6);
}

function tableLamp(r, x, y, z, { scale = 1, power = 0.55 } = {}) {
  r.turn('vase', brass, x, y, z, 0.055 * scale, 0.2 * scale, metal);
  r.turn('drum', 0xffb650, x, y + 0.19 * scale, z, 0.15 * scale, 0.2 * scale, { glow: 0.95 });
  r.light(x, y + 0.24 * scale, z + 0.1, power, 0.95 * scale);
}

/* Furniture */

function shelves(r, x, z, w, h, d, levels, fill, { color = walnut, y = floorY, back = true } = {}) {
  if (back) r.box(color, x, y + h / 2, z - d / 2 + 0.015, w, h, 0.03, planks);
  for (const s of [-1, 1]) r.box(color, x + (s * w) / 2, y + h / 2, z, 0.05, h, d, wood);
  levels.forEach((level, i) => {
    r.box(color, x, y + level, z, w - 0.04, 0.035, d - 0.01, wood);
    fill?.(x - w / 2 + 0.05, x + w / 2 - 0.05, y + level + 0.018, z + 0.01, i);
  });
  r.box(color, x, y + h, z + 0.01, w + 0.08, 0.05, d + 0.04, wood);
}

export function table(r, x, z, { radius = 0.34, h = 0.72, color = oak } = {}) {
  r.turn('cylinder', color, x, floorY + h - 0.04, z, radius, 0.045, { kind: 4, gloss: 0.3 });
  r.turn('cylinder', iron, x, floorY, z, 0.03, h - 0.03, metal);
  r.turn('plate', iron, x, floorY + 0.045, z, radius * 0.6, -0.045);
  r.turn('cylinder', iron, x, floorY, z, radius * 0.58, 0.022);
}

export function bentwoodChair(r, x, z, ry, color = 0x6b3b22) {
  r.at(x, floorY, z, ry, () => {
    const finish = { gloss: 0.4 };
    r.turn('cylinder', color, 0, 0.42, 0, 0.19, 0.03, finish);
    r.turn('cylinder', 0xb27a45, 0, 0.445, 0, 0.15, 0.01, woven);
    r.add('ring', color, 0, 0.22, 0, 0.15, 0.15, 0.1, finish, right);
    for (const s of [-1, 1]) {
      r.rod(color, [s * 0.13, 0.43, 0.12], [s * 0.17, 0, 0.17], 0.015, finish);
      r.rod(color, [s * 0.12, 0.43, -0.13], [s * 0.16, 0, -0.19], 0.015, finish);
      r.rod(color, [s * 0.17, 0.43, -0.12], [s * 0.17, 0.76, -0.2], 0.016, finish);
      r.rod(color, [s * 0.095, 0.44, -0.15], [s * 0.095, 0.74, -0.2], 0.01, finish);
    }
    r.add('arch', color, 0, 0.75, -0.2, 0.17, 0.2, 0.2, finish);
    r.add('arch', color, 0, 0.73, -0.2, 0.096, 0.13, 0.15, finish);
  });
}

export function roundStool(r, x, z, h = 0.66, color = 0xa93a27) {
  r.turn('cylinder', color, x, floorY + h - 0.07, z, 0.18, 0.075, { gloss: 0.5 });
  r.turn('cylinder', steel, x, floorY + h - 0.08, z, 0.185, 0.025, metal);
  r.turn('cylinder', steel, x, floorY, z, 0.027, h - 0.07, metal);
  r.turn('cylinder', steel, x, floorY, z, 0.15, 0.025, metal);
  r.add('ring', steel, x, floorY + 0.2, z, 0.12, 0.12, 0.13, metal, right);
}

function drawers(r, x, z, w, h, d, rows, columns = 1, color = walnut) {
  r.box(color, x, floorY + h / 2, z, w, h, d, wood);
  r.box(color, x, floorY + h, z + 0.01, w + 0.06, 0.045, d + 0.06, wood);
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < columns; j++) {
      const cx = x - w / 2 + ((j + 0.5) * w) / columns;
      const cy = floorY + 0.06 + ((i + 0.5) * (h - 0.1)) / rows;
      r.box(color, cx, cy, z + d / 2, w / columns - 0.045, (h - 0.1) / rows - 0.035, 0.03, wood);
      r.ball(brass, cx, cy, z + d / 2 + 0.03, 0.022, 0.017, 0.017, metal);
    }
  }
}

function framed(r, x, y, w, h, crop, { color = walnut, tone = 0xffffff } = {}) {
  r.box(color, x, y, 0.045, w + 0.09, h + 0.09, 0.04, wood);
  r.box(cream, x, y, 0.062, w + 0.02, h + 0.02, 0.012);
  r.print(crop, x, y, 0.07, w - 0.03, h - 0.03, { tone });
}

/* Tableware and shop goods. All stand on the given y. */

function cup(r, x, y, z, { saucer = true, size = 1, color = cream, turn = 0 } = {}) {
  if (saucer) r.turn('plate', color, x, y, z, 0.092 * size, 0.017, china);
  const base = y + (saucer ? 0.012 : 0);
  r.turn('cup', color, x, base, z, 0.062 * size, 0.082 * size, china);
  const a = turn;
  r.add('ring', color, x + Math.cos(a) * 0.066 * size, base + 0.045 * size, z - Math.sin(a) * 0.066 * size, 0.025 * size, 0.026 * size, 0.045 * size, china, 0, a);
}

function mug(r, x, y, z, color = cream) {
  r.turn('cylinder', color, x, y, z, 0.05, 0.1, china);
  r.add('ring', color, x + 0.056, y + 0.052, z, 0.03, 0.034, 0.045, china);
}

function jar(r, x, y, z, { radius = 0.075, h = 0.24, fill = 0x3a1c12, level = 0.62, lid = steel } = {}) {
  r.turn('jar', 0xe5d9c4, x, y, z, radius, h, glass);
  r.turn('cylinder', fill, x, y + 0.008, z, radius * 0.9, h * level, plaster);
  for (let i = 0; i < 9; i++) {
    const a = random() * 6.3;
    const d = Math.sqrt(random()) * radius * 0.72;
    r.add('bead', fill, x + Math.cos(a) * d, y + h * level + 0.006, z + Math.sin(a) * d, 0.018, 0.012, 0.014, enamel, 0, a);
  }
  r.turn('cylinder', lid, x, y + h * 0.98, z, radius * 0.8, 0.026, metal);
  r.ball(lid, x, y + h * 0.98 + 0.04, z, 0.018, 0.018, 0.018, metal);
}

function canister(r, x, y, z, { radius = 0.07, h = 0.2, color = steel, finish = metal } = {}) {
  r.turn('cylinder', color, x, y, z, radius, h, finish);
  r.turn('cylinder', color, x, y + h, z, radius * 1.05, 0.022, finish);
  r.ball(color, x, y + h + 0.036, z, 0.018, 0.018, 0.018, finish);
}

function kettle(r, x, y, z, { size = 1, color = steel, turn = 0 } = {}) {
  r.at(x, y, z, turn, () => {
    r.turn('pot', color, 0, 0, 0, 0.1 * size, 0.22 * size, metal);
    r.rod(color, [-0.08 * size, 0.06 * size, 0], [-0.17 * size, 0.13 * size, 0], 0.013 * size, metal);
    r.rod(color, [-0.17 * size, 0.13 * size, 0], [-0.2 * size, 0.2 * size, 0], 0.01 * size, metal);
    r.add('arch', iron, 0.075 * size, 0.12 * size, 0, 0.075 * size, 0.07 * size, 0.12 * size, enamel, 0, 0, -right);
  });
}

function siphon(r, x, y, z) {
  r.turn('cylinder', walnut, x, y, z, 0.085, 0.025, wood);
  r.rod(brass, [x + 0.1, y, z], [x + 0.1, y + 0.3, z], 0.009, metal);
  r.rod(brass, [x + 0.1, y + 0.23, z], [x, y + 0.23, z], 0.009, metal);
  r.turn('cylinder', brass, x, y + 0.02, z, 0.026, 0.035, metal);
  r.ball(0x3a1a0c, x, y + 0.13, z, 0.062, 0.045, 0.062, { gloss: 0.7 });
  r.ball(0xffecd0, x, y + 0.145, z, 0.08, 0.08, 0.08, glass);
  r.turn('cylinder', brass, x, y + 0.215, z, 0.028, 0.028, metal);
  r.turn('cylinder', 0x8a4a22, x, y + 0.26, z, 0.06, 0.06, { gloss: 0.6 });
  r.turn('cylinder', 0xffecd0, x, y + 0.245, z, 0.07, 0.17, glass);
}

function grinder(r, x, y, z) {
  const red = 0x7c2c1e;
  r.box(red, x, y + 0.02, z, 0.3, 0.04, 0.24, wood);
  r.box(red, x, y + 0.12, z, 0.24, 0.17, 0.19, wood);
  r.box(red, x, y + 0.215, z, 0.29, 0.028, 0.23, wood);
  r.box(walnut, x, y + 0.11, z + 0.1, 0.15, 0.085, 0.02, wood);
  r.ball(brass, x, y + 0.11, z + 0.118, 0.014, 0.014, 0.014, metal);
  r.turn('cylinder', iron, x, y + 0.22, z, 0.05, 0.08, enamel);
  r.turn('bowl', iron, x, y + 0.27, z, 0.11, 0.1, enamel);
  r.turn('dome', brass, x, y + 0.365, z, 0.1, 0.055, metal);
  r.ball(brass, x, y + 0.43, z, 0.018, 0.02, 0.018, metal);
  // The crank wheel turns beside the hopper.
  r.rod(iron, [x, y + 0.27, z], [x + 0.21, y + 0.27, z], 0.012, metal);
  r.add('ring', iron, x + 0.21, y + 0.25, z, 0.15, 0.15, 0.13, enamel, 0, right * 0.8);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3 + 0.3;
    const d = [Math.cos(a) * 0.145 * Math.cos(1.257), Math.sin(a) * 0.145, Math.cos(a) * 0.145 * Math.sin(1.257)];
    r.rod(iron, [x + 0.21 - d[0], y + 0.25 - d[1], z + d[2]], [x + 0.21 + d[0], y + 0.25 + d[1], z - d[2]], 0.007, enamel);
  }
}

function bowls(r, x, y, z, count, { size = 0.095, color = 0xe9e2d2, band = 0x33548c } = {}) {
  for (let i = 0; i < count; i++) {
    r.turn('bowl', color, x, y + i * 0.034, z, size, 0.085, china);
    r.add('ring', band, x, y + i * 0.034 + 0.072, z, size * 0.95, size * 0.95, 0.045, china, right);
  }
}

export function books(r, from, to, y, z, { h = 0.27, d = 0.17, palette, thick = 0.042, gaps = 0.04 } = {}) {
  const colors = palette || [0xa84a31, 0xb8864c, 0x3f6480, 0x47705f, 0x7a3a34, 0xc9a76f, 0xd1bd93, 0x5b5470, 0xb05f35, 0x2e4a5e];
  let x = from;
  while (x < to - thick) {
    if (random() < gaps && x > from + 0.1) {
      x += 0.05 + random() * 0.09;
      continue;
    }
    const w = vary(thick, 0.38);
    const height = h * (0.76 + random() * 0.24);
    const lean = random() < 0.04 ? 0.13 : 0;
    r.box(pick(colors), x + w / 2 + lean * 0.12, y + height / 2, z - random() * 0.02, w - 0.003, height, d, spine, 0, 0, -lean);
    x += w + lean * 0.24;
  }
}

export function records(r, from, to, y, z, { h = 0.31, d = 0.29 } = {}) {
  books(r, from, to, y, z, {
    h: h * 1.03,
    d,
    thick: 0.021,
    gaps: 0.012,
    palette: [0xd9c49c, 0xc96a3e, 0x54788a, 0x2f3b46, 0xb93f2e, 0xe2d5b6, 0x7d8f6c, 0x8b5b7a, 0xcf9a44, 0x3c3431, 0x9fb3ad],
  });
}

function bookStack(r, x, y, z, count, ry = 0) {
  let top = y;
  for (let i = 0; i < count; i++) {
    const h = 0.032 + random() * 0.025;
    const turn = ry + (random() - 0.5) * 0.35;
    r.box(pick([0xd6c19a, 0x496f80, 0xb1583a, 0xe3d6b9, 0x7d8c69, 0x7b3e36]), x, top + h / 2, z, vary(0.27, 0.1), h, 0.19, plain, 0, turn);
    r.box(0xefe2c5, x + Math.sin(turn) * 0.006, top + h / 2, z + 0.006, 0.23, h * 0.66, 0.19, plain, 0, turn);
    top += h;
  }
  return top;
}

/* Flowers */

function stem(r, x, y, z, tx, ty, tz, color = leafGreen) {
  r.rod(color, [x, y, z], [tx, ty, tz], 0.006);
}
export function leaves(r, x, y, z, count, size, reach) {
  for (let i = 0; i < count; i++) {
    const a = random() * 6.28;
    const d = random() * reach * 0.4;
    const color = pick([0x3f6b38, 0x5b8344, 0x365c3b, 0x6d8f4a]);
    r.add('leaf', color, x + Math.sin(a) * d, y, z + Math.cos(a) * d, vary(size, 0.3) * 0.8, vary(size, 0.3) * 0.62, size * 0.8, { gloss: 0.2 }, 0.5 + random() * 0.75, a);
  }
}

// A rounded head for hydrangeas, or a loose bunch of single blooms.
function bouquet(r, x, y, z, { type = 'bloom', colors, spreadBy = 0.2, h = 0.3, count = 14, size = 0.06 }) {
  leaves(r, x, y, z, 11, h * 0.36, spreadBy);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const a = i * 2.4 + random() * 0.5;
    const out = Math.sqrt(t) * spreadBy;
    const px = x + Math.cos(a) * out;
    const pz = z + Math.sin(a) * out;
    const py = y + h * (1 - 0.55 * t * t) + (random() - 0.5) * h * 0.2;
    stem(r, x + Math.cos(a) * out * 0.25, y, z + Math.sin(a) * out * 0.25, px, py, pz);
    const color = pick(colors);
    const tiltX = Math.sin(a) * out * 3.2 + 0.35;
    const tiltZ = -Math.cos(a) * out * 3.2;
    if (type === 'hydrangea') {
      for (let k = 0; k < 64; k++) {
        const v = 1 - ((k + 0.5) / 64) * 1.4;
        const ring = Math.sqrt(Math.max(0, 1 - v * v));
        const b = k * 2.39996;
        const normal = new THREE.Vector3(Math.cos(b) * ring, v, Math.sin(b) * ring);
        const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
        const shade = new THREE.Color(color).multiplyScalar(0.72 + random() * 0.5);
        const s = size * 0.27;
        r.put(
          'floret',
          shade,
          new THREE.Matrix4().compose(
            normal.multiplyScalar(size * 0.92).add(new THREE.Vector3(px, py, pz)),
            turn,
            new THREE.Vector3(s, s, s),
          ),
          { gloss: 0.08 },
        );
      }
    } else if (type === 'spray') {
      for (let k = 0; k < 6; k++) {
        const bx = px + (random() - 0.5) * 0.12;
        const by = py + (random() - 0.4) * 0.12;
        const bz = pz + (random() - 0.5) * 0.12;
        r.rod(leafGreen, [px, py - 0.06, pz], [bx, by, bz], 0.003);
        r.add('bead', color, bx, by, bz, size * 0.3, size * 0.3, size * 0.3);
      }
    } else {
      r.add(type, color, px, py, pz, size, size, size, floral, tiltX, random() * 6, tiltZ);
      if (type !== 'bloom') {
        r.add('bead', 0xe5a03a, px, py + size * 0.15, pz, size * 0.2, size * 0.2, size * 0.2);
      }
    }
  }
}

export function bucketOf(r, x, y, z, flowers, { radius = 0.12, h = 0.24, color = 0xa3aaa9 } = {}) {
  r.turn('bucket', color, x, y, z, radius, h, metal);
  r.add('ring', color, x, y + h * 0.62, z, radius * 0.9, radius * 0.9, 0.05, metal, right);
  bouquet(r, x, y + h * 0.86, z, flowers);
}
export function vaseOf(r, x, y, z, flowers, { radius = 0.075, h = 0.22, color = 0xdfe0d6, band = 0x3f6799 } = {}) {
  r.turn('vase', color, x, y, z, radius, h, china);
  if (band) r.add('ring', band, x, y + h * 0.52, z, radius * 0.96, radius * 0.96, 0.05, china, right);
  bouquet(r, x, y + h * 0.95, z, flowers);
}

/* Baked goods */

export function buns(r, x, y, z, { w = 0.3, d = 0.22, count = 7, color = 0xd98a3c, label = true } = {}) {
  r.turn('plate', 0xa0683a, x, y, z, w / 2 + 0.02, 0.055, woven);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4;
    const top = i > count - 3;
    const reach = top ? 0.18 : 0.62;
    r.ball(color, x + Math.cos(a) * reach * (w / 2), y + (top ? 0.12 : 0.065), z + Math.sin(a) * reach * (d / 2), vary(0.062, 0.1), 0.045, 0.056, bread);
  }
  if (label) {
    r.box(cream, x + 0.03, y + 0.05, z + w / 2 + 0.025, 0.09, 0.065, 0.006, plain, -0.2);
    r.box(0x6a5140, x + 0.03, y + 0.058, z + w / 2 + 0.03, 0.055, 0.006, 0.004, plain, -0.2);
  }
}
function cake(r, x, y, z, { color, top = color, fruit, layers = 0, radius = 0.13, h = 0.12 }) {
  r.turn('plate', cream, x, y, z, radius * 1.4, 0.025, china);
  r.turn('cylinder', color, x, y + 0.02, z, radius, h, { kind: 4, gloss: 0.2 });
  r.turn('cylinder', top, x, y + 0.018 + h, z, radius * 1.025, 0.016, { gloss: 0.35 });
  for (let i = 0; i < layers; i++) {
    r.turn('cylinder', 0xd99655, x, y + 0.02 + (h * (i + 0.7)) / (layers + 0.7), z, radius * 1.012, 0.016);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const px = x + Math.cos(a) * radius * 0.76;
    const pz = z + Math.sin(a) * radius * 0.76;
    r.ball(0xfff2dc, px, y + 0.04 + h, pz, 0.026, 0.02, 0.026, china);
    if (fruit) r.add('bead', pick(fruit), px, y + 0.066 + h, pz, 0.023, 0.027, 0.023, { gloss: 0.7 });
  }
}
function chalkboard(words, face, w = 384, h = 288) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  c.fillStyle = '#17211f';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#ecd3ac';
  c.textAlign = 'center';
  c.font = type(42, face);
  c.fillText(words[0], w / 2, 52);
  c.fillRect(w * 0.2, 68, w * 0.6, 2);
  c.font = type(26, face);
  words.slice(1).forEach(([name, price], i) => {
    const y = 110 + i * 37;
    c.textAlign = 'left';
    c.fillText(name, 32, y);
    c.textAlign = 'right';
    c.fillText(price, w - 32, y);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function board(r, words, face, x, y, w, h) {
  r.box(oak, x, y, 0.045, w + 0.08, h + 0.08, 0.05, wood);
  r.plate(chalkboard(words, face), x, y, 0.074, w, h).material.color.setScalar(0.72);
}

// Gilded lettering on the inside of a window.
export function windowLettering(text, face, size = 136) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const c = canvas.getContext('2d');
  c.fillStyle = c.strokeStyle = '#f7ecd8';
  c.font = type(size, face);
  c.textAlign = 'center';
  const radius = 1150;
  const widths = [...text].map((letter) => c.measureText(letter).width + 16);
  let along = -widths.reduce((a, b) => a + b) / 2;
  [...text].forEach((letter, i) => {
    const angle = (along + widths[i] / 2) / radius;
    along += widths[i];
    c.save();
    c.translate(512 + Math.sin(angle) * radius, 170 + radius - Math.cos(angle) * radius);
    c.rotate(angle);
    c.fillText(letter, 0, 0);
    c.restore();
  });
  c.lineWidth = 5;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(512 + s * 28, 284);
    c.bezierCurveTo(512 + s * 90, 236, 512 + s * 120, 326, 512 + s * 210, 280);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(512, 258);
  c.lineTo(532, 284);
  c.lineTo(512, 310);
  c.lineTo(492, 284);
  c.fill();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Pictures cropped from the painted props: x, y, width, height in pixels.
export const art = {
  fuji: [1103, 236, 43, 46],
  village: [1159, 238, 41, 40],
  maple: [1210, 238, 36, 38],
  crane: [1272, 150, 40, 45],
  church: [555, 116, 41, 58],
  cake: [270, 525, 55, 50],
  mountain: [1272, 510, 69, 56],
  covers: [
    [949, 688, 70, 72],
    [1033, 688, 67, 72],
    [1117, 696, 72, 64],
    [1215, 696, 68, 64],
    [1308, 696, 69, 64],
  ],
};

/* The eight shops. X runs along the window and -Z leads to the back wall. */

function moriCoffee(r) {
  r.shell({ wall: 0xb88a56, trim: 0x54331f, floor: 0x7a4a2b });
  const y = 1.25;
  // Brewing counter along the open window.
  r.box(walnut, -0.8, 0.73, -0.42, 3.8, 1, 0.5, planks);
  r.box(0xa9693a, -0.8, y - 0.02, -0.42, 3.9, 0.05, 0.62, { kind: 1, gloss: 0.25 });
  vaseOf(r, -2.4, y, -0.4, { type: 'spray', colors: [0xfff4da, 0xf6e6bd], h: 0.34, spreadBy: 0.22, count: 26, size: 0.05 }, { color: 0xc9c9c2, radius: 0.1, h: 0.28, band: 0 });
  grinder(r, -1.72, y, -0.42);
  jar(r, -1.05, y, -0.34, { radius: 0.088, h: 0.27 });
  jar(r, -0.85, y, -0.42, { radius: 0.082, h: 0.25, fill: 0x54301a });
  jar(r, -0.66, y, -0.33, { radius: 0.082, h: 0.25, fill: 0x2a130d });
  siphon(r, -0.36, y, -0.36);
  siphon(r, -0.08, y, -0.46);
  cup(r, 0.86, y, -0.3, { turn: -0.7 });
  // Back bar with cups on a wall that hides the kitchen.
  const barZ = -1.85;
  r.box(0x3b241a, -1.12, 1.6, barZ - 0.24, 3.5, 2.8, 0.1, planks);
  r.box(walnut, -1.12, 0.68, barZ, 3.4, 0.9, 0.5, planks);
  r.box(0x8b5532, -1.12, 1.15, barZ, 3.46, 0.05, 0.56, wood);
  shelves(r, -1.98, barZ - 0.06, 1.6, 1.5, 0.28, [0.3, 0.62, 0.92, 1.21], (a, b, h, z, i) => {
    if (i === 3) spread(6, a + 0.1, b - 0.1, (x) => jar(r, x, h, z, { radius: 0.07, h: 0.17, fill: pick([0x5a3519, 0xa88650, 0x2f1a10]) }));
    else spread(6, a + 0.1, b - 0.1, (x) => (i === 2 ? mug(r, x, h, z, pick([cream, 0xb9a588, 0x7e8f88])) : cup(r, x, h, z, { turn: vary(-0.4, 0.8) })));
  }, { y: 1.16, color: 0x4d2e1d });
  shelves(r, -0.3, barZ - 0.06, 1.72, 1.5, 0.28, [0.3, 0.62, 0.92, 1.21], (a, b, h, z, i) => {
    if (i === 3) spread(5, a + 0.14, b - 0.14, (x) => canister(r, x, h, z, { radius: 0.085, h: 0.17, color: pick([steel, brass]) }));
    else spread(7, a + 0.1, b - 0.1, (x) => cup(r, x, h, z, { turn: vary(-0.4, 0.8) }));
  }, { y: 1.16, color: 0x4d2e1d });
  spread(4, -2.6, -1.5, (x) => mug(r, x, 1.18, barZ + 0.12, 0xd4c3a4));
  canister(r, -1.1, 1.18, barZ + 0.1, { color: copper, h: 0.24, radius: 0.09 });
  kettle(r, -0.7, 1.18, barZ + 0.1, { color: brass, turn: 0.5 });
  bowls(r, -0.2, 1.18, barZ + 0.08, 3, { size: 0.085 });
  // Quiet tables to the side and at the back.
  table(r, 1.45, -1.25, { radius: 0.33 });
  cup(r, 1.36, floorY + 0.725, -1.16);
  vaseOf(r, 1.56, floorY + 0.725, -1.33, { colors: [0xf0a47c, 0xf6dcae, 0xe58862], h: 0.17, spreadBy: 0.09, count: 9, size: 0.045 }, { radius: 0.045, h: 0.15 });
  bentwoodChair(r, 0.98, -1.3, right + 0.25);
  bentwoodChair(r, 1.92, -1.2, -right - 0.3);
  table(r, 1.4, -2.85, { radius: 0.36 });
  tableLamp(r, 1.58, floorY + 0.725, -3.04, { scale: 1.1, power: 0.75 });
  cup(r, 1.6, floorY + 0.725, -2.7);
  bentwoodChair(r, 0.88, -2.75, right);
  bentwoodChair(r, 1.95, -2.7, -right);
  r.at(-2.34, 0, -4, 0, () => {
    framed(r, 3.35, 1.95, 0.34, 0.42, art.crane);
    framed(r, 4.05, 1.86, 0.36, 0.4, art.fuji);
    sconce(r, 3.72, 2.22, 0.17, 0.5);
  });
  r.rightWall(() => {
    framed(r, 1.05, 1.9, 0.34, 0.38, art.maple);
    framed(r, 1.95, 1.85, 0.4, 0.42, art.village);
    sconce(r, 1.5, 2.2, 0.17);
    r.box(oak, 3.05, 1.52, 0.09, 0.9, 0.05, 0.17, wood);
    spread(3, 2.75, 3.35, (x) => vaseOf(r, x, 1.545, 0.1, { type: 'leaf', colors: [0x6d8f4a], h: 0.1, spreadBy: 0.05, count: 2, size: 0.04 }, { radius: 0.05, h: 0.12, color: pick([0xa75a37, 0x5b7f85, cream]), band: 0 }));
  });
  pendant(r, -1.85, 2.24, -0.95, { size: 0.24, power: 1.05 });
  pendant(r, -0.5, 2.24, -0.95, { size: 0.24, power: 1.05 });
  pendant(r, 1.4, 2.12, -1.5, { size: 0.24, power: 1.15 });
}

function barberChair(r, x, z, ry, headrest = true) {
  const red = 0xa52f22;
  const hide = { gloss: 0.5 };
  r.at(x, floorY, z, ry, () => {
    r.turn('plate', steel, 0, 0.055, 0, 0.27, -0.055, metal);
    r.turn('cylinder', steel, 0, 0.04, 0, 0.075, 0.33, metal);
    r.box(cream, 0, 0.4, 0, 0.52, 0.09, 0.5, china);
    r.box(red, 0, 0.475, 0.01, 0.47, 0.09, 0.47, hide);
    r.box(red, 0, 0.8, -0.27, 0.46, 0.62, 0.1, hide, -0.18);
    r.box(cream, 0, 0.8, -0.325, 0.5, 0.66, 0.05, china, -0.18);
    // The headrest comes off for a haircut.
    if (headrest) r.box(red, 0, 1.2, -0.35, 0.27, 0.15, 0.09, hide, -0.18);
    for (const s of [-1, 1]) {
      if (headrest) r.rod(steel, [s * 0.15, 1.06, -0.33], [s * 0.1, 1.18, -0.36], 0.012, metal);
      r.box(cream, s * 0.29, 0.7, 0, 0.07, 0.045, 0.4, china);
      r.rod(steel, [s * 0.29, 0.42, 0.13], [s * 0.29, 0.68, 0.15], 0.018, metal);
      r.rod(steel, [s * 0.29, 0.42, -0.13], [s * 0.29, 0.68, -0.15], 0.018, metal);
      r.rod(steel, [s * 0.17, 0.4, 0.23], [s * 0.17, 0.13, 0.45], 0.018, metal);
    }
    r.box(steel, 0, 0.13, 0.47, 0.42, 0.025, 0.15, metal, 0.25);
    r.box(0xf2ead8, 0.02, 0.98, -0.235, 0.2, 0.3, 0.02, plaster, -0.18);
  });
}

function namiBarber(r) {
  r.shell({ wall: 0xa9b79c, posts: false, trim: 0x6b4630, lower: 0x3f6f69, floor: 0xd8c7a4, checks: true });
  // Mirrors, bottles and basins along the back.
  r.box(walnut, 0, 0.64, -3.72, 4.4, 0.8, 0.5, planks);
  r.box(cream, 0, 1.06, -3.7, 4.46, 0.05, 0.58, { kind: 4, gloss: 0.5 });
  for (const x of [-1.4, 0, 1.4]) {
    r.at(x, 0, -3.93, 0, () => {
      r.box(0x7a4526, 0, 1.82, 0, 0.9, 1.34, 0.07, wood);
      r.box(0xc3d3cf, 0, 1.8, 0.035, 0.72, 1.14, 0.03, mirror);
      r.add('arch', 0x7a4526, 0, 2.46, 0.01, 0.34, 0.11, 0.6, wood);
      r.ball(brass, 0, 2.56, 0.03, 0.05, 0.045, 0.03, metal);
      r.turn('bowl', cream, 0, 1.03, 0.25, 0.19, 0.09, china);
      r.rod(steel, [0, 1.08, 0.08], [0, 1.24, 0.08], 0.013, metal);
      r.rod(steel, [0, 1.24, 0.08], [0, 1.22, 0.19], 0.012, metal);
      spread(4, -0.62, -0.3, (px, i) => r.turn('bottle', [0x78a0a0, 0xb75b35, 0xe9d8b2, 0x426a55][i], px, 1.085, 0.2 + 0.05 * (i % 2), 0.034, 0.19, { gloss: 0.8 }));
      r.turn('cylinder', 0xcfe0dc, 0.36, 1.085, 0.22, 0.04, 0.11, { gloss: 0.7 });
      for (let i = 0; i < 4; i++) r.rod(pick([0x34292a, 0x7a4526, steel]), [0.36, 1.1, 0.22], [0.33 + i * 0.022, 1.29, 0.2 + (i % 2) * 0.03], 0.007);
    });
  }
  for (const x of [-0.7, 0.7]) r.at(x, 0, -3.95, 0, () => sconce(r, 0, 2.05, 0.17, x < 0 ? 0.55 : 0.75));
  barberChair(r, -1.25, -2.1, 0.45);
  barberChair(r, 1.28, -1.5, -0.55, false);
  // Waiting bench and coat stand by the window.
  r.leftWall(() => {
    r.box(walnut, 1.75, 0.62, 0.3, 1.3, 0.08, 0.42, wood);
    r.box(0x7e3427, 1.75, 0.69, 0.3, 1.24, 0.08, 0.4, leather);
    r.box(0x7e3427, 1.75, 1.03, 0.08, 1.24, 0.5, 0.08, leather);
    for (const x of [1.18, 2.32]) r.box(walnut, x, 0.42, 0.3, 0.06, 0.4, 0.38, wood);
    framed(r, 1.4, 1.85, 0.4, 0.44, art.mountain);
    framed(r, 2.1, 1.85, 0.34, 0.44, art.crane);
    sconce(r, 2.75, 2.1);
  });
  r.rightWall(() => {
    shelves(r, 1.75, 0.16, 1.15, 0.95, 0.24, [0.06, 0.36, 0.66], (a, b, h, z, i) => {
      spread(5, a + 0.1, b - 0.1, (x) => {
        if (i === 1) {
          for (let k = 0; k < 3; k++) r.add('loaf', pick([cream, 0xe7d9bd, 0x86aaa3]), x, h + 0.045 + k * 0.07, z, 0.075, 0.09, 0.09, plaster, right);
        } else r.turn('bottle', pick([0x8d4a2a, 0x6d9693, 0xd8b56f, 0x3d5d4d]), x, h, z, 0.04, 0.22, { gloss: 0.8 });
      });
    }, { y: 1.3 });
    framed(r, 0.7, 1.9, 0.3, 0.36, art.maple);
    sconce(r, 2.75, 2.1);
  });
  // Lace on a brass rail across the middle pane.
  r.rod(brass, [-1.75, 1.545, -0.17], [-0.02, 1.545, -0.17], 0.01, metal);
  for (let i = 0; i < 30; i++) {
    r.box(0xe8dcc6, -1.71 + i * 0.0575, 1.29, -0.17 + 0.017 * (i % 2), 0.062, 0.48, 0.006, plaster, 0, i % 2 ? 0.4 : -0.4);
  }
  r.box(0x5f3a25, -0.45, 0.99, -0.24, 3.8, 0.06, 0.34, wood);
  vaseOf(r, -2.06, 1.02, -0.25, { type: 'hydrangea', colors: [0xf0d9cc, 0xe9b9b0], h: 0.22, spreadBy: 0.14, count: 7, size: 0.082 }, { radius: 0.11, h: 0.32, color: 0xb9c7c6 });
  r.plate(windowLettering('BARBER', 'Holtwood One SC', 118), -0.9, 1.83, -0.05, 1.32, 0.5, 0, true);
  pendant(r, -1.1, 2.4, -1.5, { shade: 'globe', size: 0.27, power: 1.3 });
  pendant(r, 1.1, 2.4, -1.5, { shade: 'globe', size: 0.27, power: 1.3 });
}

function hanaFlowers(r) {
  r.shell({ wall: 0x8b8a63, posts: false, trim: 0x4a4433, lower: 0x4d4632, ceiling: 0x5a4432, floor: 0x7a5638 });
  const reds = [0x8e2f3c, 0xb5483f, 0x74263a];
  const blues = [0x5f7fd0, 0x7e97df, 0x4d69b8];
  const violets = [0x9a72c4, 0xb18bd6];
  const golds = [0xf2b43c, 0xf6cd5e, 0xe99a2e];
  const corals = [0xf2865c, 0xf5a981, 0xe86a48];
  const whites = [0xfff6e2, 0xf5e8c9];
  // A stepped stand rises from the window.
  for (let i = 0; i < 3; i++) {
    const h = 0.72 + i * 0.29;
    r.box(0x6b442a, -1.05, floorY + h / 2, -0.42 - i * 0.44, 3.55, h, 0.44, planks);
    r.box(oak, -1.05, floorY + h, -0.42 - i * 0.44, 3.62, 0.04, 0.46, wood);
  }
  const front = floorY + 0.74;
  bucketOf(r, -2.4, front, -0.42, { type: 'hydrangea', colors: blues, h: 0.27, spreadBy: 0.24, count: 8, size: 0.115 }, { radius: 0.15, h: 0.28 });
  bucketOf(r, -1.68, front, -0.36, { type: 'hydrangea', colors: violets, h: 0.2, spreadBy: 0.17, count: 7, size: 0.082 });
  bucketOf(r, -1.12, front, -0.4, { colors: whites, type: 'spray', h: 0.26, spreadBy: 0.17, count: 20, size: 0.05 }, { radius: 0.09, h: 0.19 });
  bucketOf(r, -0.56, front, -0.4, { colors: reds, h: 0.29, spreadBy: 0.2, count: 16, size: 0.082 }, { radius: 0.13, h: 0.26 });
  bucketOf(r, 0.05, front, -0.36, { colors: corals, h: 0.21, spreadBy: 0.17, count: 13, size: 0.068 });
  bucketOf(r, 0.5, front, -0.42, { type: 'hydrangea', colors: [0xdfe3bb, 0xb9c88c], h: 0.17, spreadBy: 0.11, count: 5, size: 0.075 }, { radius: 0.085, h: 0.17 });
  const middle = front + 0.29;
  bucketOf(r, -2.55, middle, -0.86, { colors: reds, h: 0.36, spreadBy: 0.2, count: 14, size: 0.08 });
  bucketOf(r, -1.95, middle, -0.86, { type: 'lily', colors: whites, h: 0.4, spreadBy: 0.24, count: 8, size: 0.12 }, { radius: 0.13, h: 0.26 });
  bucketOf(r, -1.35, middle, -0.86, { type: 'lily', colors: golds, h: 0.35, spreadBy: 0.17, count: 9, size: 0.078 });
  bucketOf(r, -0.75, middle, -0.86, { type: 'lily', colors: whites, h: 0.4, spreadBy: 0.22, count: 7, size: 0.115 }, { radius: 0.12 });
  bucketOf(r, -0.12, middle, -0.86, { colors: golds, h: 0.31, spreadBy: 0.18, count: 14, size: 0.062 });
  bucketOf(r, 0.45, middle, -0.86, { type: 'hydrangea', colors: blues, h: 0.25, spreadBy: 0.16, count: 5, size: 0.1 });
  const rear = middle + 0.29;
  bucketOf(r, -2.35, rear, -1.3, { colors: golds, type: 'lily', h: 0.42, spreadBy: 0.24, count: 16, size: 0.06 });
  bucketOf(r, -1.62, rear, -1.3, { colors: corals, h: 0.38, spreadBy: 0.2, count: 14, size: 0.075 });
  bucketOf(r, -0.9, rear, -1.3, { type: 'spray', colors: golds, h: 0.38, spreadBy: 0.2, count: 22, size: 0.05 });
  bucketOf(r, -0.2, rear, -1.3, { colors: [0xd64531, 0xe46a4a], h: 0.36, spreadBy: 0.18, count: 14, size: 0.07 });
  bucketOf(r, 0.4, rear, -1.3, { type: 'hydrangea', colors: violets, h: 0.28, spreadBy: 0.15, count: 5, size: 0.09 });
  // Wrapping bench, ribbons and paper at the back.
  drawers(r, 1.42, -3.35, 1.45, 0.84, 0.55, 3, 2, oak);
  r.box(0xd8b98a, 1.1, floorY + 0.88, -3.3, 0.5, 0.008, 0.36, plain, 0, 0.2);
  spread(3, 1.55, 1.98, (x, i) => r.add('cylinder', [0xd8a06c, 0x92a889, 0xe4d3b0][i], x - 0.2, floorY + 0.92, -3.5 + i * 0.09, 0.045, 0.5, 0.045, plaster, 0, 0, -right));
  vaseOf(r, 1.95, floorY + 0.87, -3.2, { colors: golds, h: 0.26, spreadBy: 0.13, count: 12, size: 0.05 }, { radius: 0.085, h: 0.24 });
  r.at(-2.34, 0, -4, 0, () => {
    spread(4, 3.05, 4.2, (x, i) => {
      r.add('cylinder', [0xcf5f3d, 0xe3a27f, 0x7fa39a, 0x4f6a78][i], x, 1.86, 0.13, 0.13, 0.17, 0.13, { gloss: 0.3 }, 0, 0, right);
      r.add('cylinder', cream, x + 0.01, 1.86, 0.13, 0.05, 0.19, 0.05, plain, 0, 0, right);
      r.box([0xcf5f3d, 0xe3a27f, 0x7fa39a, 0x4f6a78][i], x - 0.08, 1.62, 0.255, 0.06, 0.36, 0.006, plain, 0, 0.3, 0.05);
    });
    r.rod(brass, [2.8, 1.86, 0.13], [4.45, 1.86, 0.13], 0.014, metal);
    r.box(oak, 3.6, 2.3, 0.14, 1.75, 0.04, 0.26, wood);
    spread(6, 2.9, 4.3, (x, i) => (i % 2 ? vaseOf(r, x, 2.32, 0.14, { type: 'leaf', colors: [leafGreen], h: 0.12, spreadBy: 0.07, count: 2, size: 0.04 }, { radius: 0.075, h: 0.17, color: pick([0xb0623d, 0x5f878a]), band: 0 }) : r.turn('bucket', 0x9da4a2, x, 2.32, 0.14, 0.09, 0.17, metal)));
    shelves(r, 1.2, 0.18, 2, 2.05, 0.32, [0.12, 0.6, 1.1, 1.58], (a, b, h, z) => {
      spread(5, a + 0.18, b - 0.18, (x, i) => {
        if (i % 2) jar(r, x, h, z, { radius: 0.085, h: 0.24, fill: pick([0xa88b58, 0x6f7f4d, 0xb86645]) });
        else r.turn('vase', pick([0x7295a2, 0xba6543, 0xdccfae, 0x54725c]), x, h, z, 0.1, 0.27, china);
      });
    });
  });
  r.rightWall(() => {
    r.box(oak, 2.35, 0.7, 0.25, 1.8, 0.05, 0.36, wood);
    for (const x of [1.55, 3.15]) r.box(walnut, x, 0.46, 0.25, 0.06, 0.46, 0.32, wood);
    bucketOf(r, 1.8, 0.725, 0.25, { colors: corals, type: 'lily', h: 0.4, spreadBy: 0.17, count: 11, size: 0.07 }, { radius: 0.1 });
    bucketOf(r, 2.4, 0.725, 0.25, { colors: reds, h: 0.32, spreadBy: 0.19, count: 14, size: 0.075 }, { radius: 0.11 });
    bucketOf(r, 3, 0.725, 0.25, { type: 'hydrangea', colors: blues, h: 0.22, spreadBy: 0.16, count: 6, size: 0.1 }, { radius: 0.11 });
    framed(r, 1.35, 1.9, 0.4, 0.42, art.covers[4]);
    framed(r, 2.5, 1.95, 0.36, 0.4, art.maple);
  });
  r.leftWall(() => {
    for (const [h, x] of [[1.62, 1.0], [2.12, 1.45]]) {
      r.box(oak, x, h, 0.15, 1.5, 0.04, 0.27, wood);
      for (const s of [-0.6, 0.6]) r.box(walnut, x + s, h - 0.09, 0.09, 0.04, 0.16, 0.18, wood);
    }
    spread(5, 0.42, 1.6, (x, i) =>
      vaseOf(r, x, 1.64, 0.16, i % 2 ? { colors: reds, h: 0.18, spreadBy: 0.09, count: 8, size: 0.05 } : { type: 'spray', colors: whites, h: 0.2, spreadBy: 0.09, count: 10, size: 0.045 }, { radius: 0.075, h: 0.2, color: pick([0xb0623d, 0x5f878a, 0xdccfae]), band: 0 }));
    spread(4, 0.95, 2.0, (x, i) => bucketOf(r, x, 2.14, 0.16, { type: 'leaf', colors: [0x5b8344, 0x6d8f4a], h: 0.16, spreadBy: 0.1, count: 7, size: 0.06 }, { radius: 0.09, h: 0.16, color: i % 2 ? 0xb0623d : 0x9da4a2 }));
    framed(r, 2.9, 1.95, 0.5, 0.52, art.covers[4]);
  });
  // Baskets hang from the beams.
  for (const [x, z] of [[-0.05, -0.95], [0.95, -1.95]]) {
    r.turn('bucket', 0xb4753c, x, 2.26, z, 0.21, 0.24, woven);
    r.add('arch', 0x8a5429, x, 2.46, z, 0.2, 0.42, 0.2, woven);
    bouquet(r, x, 2.44, z, { type: 'spray', colors: whites, h: 0.13, spreadBy: 0.15, count: 9, size: 0.05 });
  }
  const white = { color: 0xf1d6a6, size: 0.27, lit: 0.72 };
  pendant(r, -1.75, 2.46, -0.62, { ...white, power: 1.15 });
  pendant(r, 0.75, 2.4, -0.75, { ...white, power: 1.1 });
  pendant(r, 1.5, 2.35, -2.3, { ...white, power: 1.5 });
  pendant(r, -1.1, 2.4, -2.6, { ...white, power: 0.95 });
}

function ramenBowl(r, x, y, z, sticks = true) {
  r.turn('bowl', 0xb83425, x, y, z, 0.13, 0.11, china);
  r.turn('cylinder', 0xc77a32, x, y + 0.085, z, 0.118, 0.008, { gloss: 0.8 });
  for (let i = 0; i < 8; i++) {
    r.rod(0xf0d08a, [x - 0.08 + i * 0.013, y + 0.096, z - 0.05], [x - 0.05 + i * 0.013, y + 0.1, z + 0.07], 0.006);
  }
  r.ball(0xfbf0d8, x + 0.055, y + 0.1, z - 0.03, 0.034, 0.018, 0.028, china);
  r.ball(0xf09a2b, x + 0.055, y + 0.113, z - 0.03, 0.017, 0.01, 0.015, china);
  r.box(0x20352a, x - 0.03, y + 0.135, z - 0.095, 0.075, 0.09, 0.006, plain, -0.3);
  if (!sticks) return;
  r.rod(0x8b3a25, [x - 0.12, y + 0.118, z + 0.03], [x + 0.17, y + 0.128, z + 0.075], 0.006);
  r.rod(0x8b3a25, [x - 0.12, y + 0.118, z + 0.05], [x + 0.17, y + 0.128, z + 0.095], 0.006);
}

function chopsticks(r, x, y, z) {
  r.turn('cylinder', steel, x, y, z, 0.055, 0.14, metal);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const d = 0.035 * Math.sqrt((i + 0.5) / 12);
    r.rod(0xe4bd80, [x + Math.cos(a) * d * 0.7, y + 0.05, z + Math.sin(a) * d * 0.7], [x + Math.cos(a) * d * 1.8, y + vary(0.27, 0.05), z + Math.sin(a) * d * 1.8], 0.007);
  }
}

function yoruRamen(r) {
  r.shell({ wall: 0xa9784a, trim: 0x492b1f, floor: 0x5f5652, checks: true, lower: 0x5b3323 });
  // Two-level counter with stools under the window.
  const top = floorY + 1.02;
  r.box(0x4b2a1e, -0.95, floorY + 0.49, -1.05, 3.95, 0.96, 0.3, planks);
  r.box(0xb5402a, -0.95, top, -0.96, 4.05, 0.055, 0.52, { kind: 1, gloss: 0.5 });
  r.box(0x7a2a1e, -0.95, top + 0.055, -1.2, 4.05, 0.07, 0.05, { kind: 1, gloss: 0.3 });
  r.box(0xc6864a, -0.95, top + 0.0875, -1.37, 4.05, 0.045, 0.38, { kind: 1, gloss: 0.3 });
  spread(4, -2.3, 0.35, (x) => roundStool(r, x, -0.45, 0.82));
  const y = top + 0.028;
  chopsticks(r, -2.12, y, -1.06);
  chopsticks(r, 0.05, y, -1.06);
  for (const x of [-1.95, -0.2]) {
    r.turn('bottle', 0x3a1812, x, y, -1.08, 0.035, 0.17, { gloss: 0.9 });
    r.turn('bottle', 0xb23a21, x + 0.1, y, -1.06, 0.032, 0.15, { gloss: 0.9 });
    r.turn('cylinder', cream, x + 0.2, y, -1.07, 0.032, 0.1, china);
  }
  ramenBowl(r, -1.15, y, -0.92);
  ramenBowl(r, -0.533, y, -0.86, false);
  bowls(r, 0.96, y, -1.0, 3, { size: 0.1 });
  r.turn('cup', 0x4d6b64, -0.8, y, -0.98, 0.045, 0.09, china);
  bowls(r, -2.55, top + 0.11, -1.36, 3, { band: 0xb23a2b });
  spread(3, -0.72, -0.34, (x) => r.turn('bottle', pick([0x33543f, 0x5a2f1c]), x, top + 0.11, -1.38, 0.045, 0.3, { gloss: 0.9 }));
  // Tiled kitchen: stove, stock pots, hood and hanging ladles.
  const wallZ = -3.0;
  r.box(0xcfc3a5, -1.05, 1.62, wallZ - 0.05, 3.5, 2.75, 0.08, tiles);
  r.box(0x4b2a1e, 0.72, 1.62, wallZ - 0.02, 0.12, 2.76, 0.2, wood);
  r.box(steel, -1.3, floorY + 0.45, wallZ + 0.3, 2.5, 0.9, 0.55, metal);
  r.box(0x8f8b85, -1.3, floorY + 0.92, wallZ + 0.3, 2.56, 0.04, 0.6, metal);
  r.box(0x99958e, -1.3, 2.5, wallZ + 0.32, 2.35, 0.36, 0.62, metal);
  r.box(steel, -1.3, 2.3, wallZ + 0.62, 2.4, 0.05, 0.04, metal);
  for (const [x, radius, h] of [[-2.15, 0.21, 0.38], [-1.45, 0.25, 0.3], [-0.75, 0.17, 0.26]]) {
    const base = floorY + 0.96;
    r.turn('cylinder', iron, x, base - 0.015, wallZ + 0.32, radius * 0.95, 0.03, metal);
    r.turn('cylinder', 0xd2691f, x, base - 0.004, wallZ + 0.32, radius * 1.02, 0.012, glow);
    r.turn('cylinder', steel, x, base + 0.02, wallZ + 0.32, radius, h, metal);
    r.add('ring', steel, x, base + 0.02 + h, wallZ + 0.32, radius, radius, 0.14, metal, right);
    r.turn('dome', steel, x, base + 0.02 + h, wallZ + 0.32, radius * 0.97, 0.06, metal);
    r.ball(iron, x, base + 0.1 + h, wallZ + 0.32, 0.03, 0.02, 0.03);
    for (const s of [-1, 1]) r.add('ring', steel, x + s * radius, base + h * 0.72, wallZ + 0.32, 0.05, 0.035, 0.1, metal, right);
  }
  r.rod(steel, [-2.4, 2.18, wallZ + 0.5], [-0.2, 2.18, wallZ + 0.5], 0.013, metal);
  spread(6, -2.25, -0.4, (x, i) => {
    const drop = 0.3 + 0.07 * (i % 3);
    r.rod(steel, [x, 2.18, wallZ + 0.52], [x, 2.18 - drop, wallZ + 0.53], 0.009, metal);
    r.turn(i % 2 ? 'bowl' : 'plate', steel, x, 2.1 - drop, wallZ + 0.53, 0.085, 0.07, metal, 0.7);
  });
  shelves(r, 0.12, wallZ + 0.14, 1, 1.6, 0.28, [0.32, 0.66, 1.0, 1.34], (a, b, h, z, i) => {
    spread(4, a + 0.12, b - 0.12, (x) => (i === 3 ? r.turn('bottle', pick([0x33543f, 0x6c3a1e, 0xcbb489]), x, h, z, 0.05, 0.24, { gloss: 0.9 }) : bowls(r, x, h, z, 2 + Math.floor(random() * 4), { size: 0.098 })));
  }, { y: 1.12, color: 0x5b3323 });
  r.box(walnut, 0.12, floorY + 0.43, wallZ + 0.25, 1.05, 0.86, 0.45, planks);
  r.box(0xc6864a, 0.12, floorY + 0.88, wallZ + 0.25, 1.1, 0.045, 0.5, wood);
  r.box(0xe0b47c, 0.05, floorY + 0.92, wallZ + 0.3, 0.42, 0.03, 0.28, wood);
  // Dining side, seen through the open door.
  r.box(0x8f5630, 1.95, floorY + 0.7, -2.55, 0.75, 0.05, 1.05, { kind: 1, gloss: 0.3 });
  for (const [x, z] of [[1.65, -2.1], [2.25, -2.1], [1.65, -3], [2.25, -3]]) r.box(iron, x, floorY + 0.34, z, 0.05, 0.68, 0.05);
  for (const z of [-1.72, -3.35]) {
    r.box(0x8f5630, 1.9, floorY + 0.42, z, 0.8, 0.05, 0.28, wood);
    for (const x of [1.58, 2.2]) r.box(iron, x, floorY + 0.2, z, 0.05, 0.4, 0.24);
  }
  chopsticks(r, 2.15, floorY + 0.725, -2.72);
  ramenBowl(r, 1.8, floorY + 0.725, -2.4);
  r.rightWall(() => {
    framed(r, 1.15, 1.95, 0.5, 0.42, art.mountain);
    for (const [i, word] of ['味噌', '醤油', '餃子', '焼酎'].entries()) {
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 256;
      const c = canvas.getContext('2d');
      c.fillStyle = '#d6a76b';
      c.fillRect(0, 0, 96, 256);
      c.fillStyle = '#2b1712';
      c.textAlign = 'center';
      c.font = type(74, 'Potta One', '"Hiragino Mincho ProN", serif');
      [...word].forEach((letter, j) => c.fillText(letter, 48, 104 + j * 88));
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      r.box(0xb9824a, 1.75 + i * 0.29, 1.95, 0.04, 0.21, 0.56, 0.03, wood);
      r.plate(map, 1.75 + i * 0.29, 1.95, 0.058, 0.19, 0.53).material.color.setScalar(0.75);
    }
  });
  r.at(-2.34, 0, -4, 0, () => {
    board(r, ['Tonight', ['Shoyu ramen', '9'], ['Miso ramen', '10'], ['Gyoza', '5'], ['Sake', '4']], 'Potta One', 4.0, 1.85, 0.8, 0.62);
    r.box(oak, 4.0, 1.38, 0.12, 0.95, 0.04, 0.22, wood);
    spread(6, 3.62, 4.38, (x, i) => r.turn('bottle', [0x33543f, 0xcbb489, 0x5a2f1c][i % 3], x, 1.4, 0.13, 0.045, i % 2 ? 0.26 : 0.31, { gloss: 0.9 }));
  });
  const amber = { color: 0xe39a32, size: 0.25 };
  pendant(r, -2.0, 2.26, -0.98, { ...amber, power: 0.95 });
  pendant(r, -0.72, 2.26, -0.98, { ...amber, power: 0.95 });
  pendant(r, 0.45, 2.26, -0.98, { ...amber, power: 0.8 });
  pendant(r, 1.75, 2.24, -2.3, { ...amber, power: 1.3 });
  r.light(-1.3, 2.2, wallZ + 0.7, 0.85, 0);
}

function roaster(r, x, z) {
  const y = floorY;
  r.at(x, y, z, 0.28, () => {
    r.box(iron, 0, 0.36, -0.1, 0.62, 0.72, 0.9, enamel);
    r.add('cylinder', 0x30313a, 0, 1.12, -0.62, 0.42, 0.92, 0.42, { gloss: 0.6 }, right);
    r.add('cylinder', brass, 0, 1.12, 0.28, 0.44, 0.035, 0.44, metal, right);
    r.add('cylinder', 0x3a3a42, 0, 1.12, 0.31, 0.37, 0.02, 0.37, { gloss: 0.6 }, right);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      r.ball(brass, Math.cos(a) * 0.405, 1.12 + Math.sin(a) * 0.405, 0.32, 0.016, 0.016, 0.016, metal);
    }
    r.add('ring', brass, 0, 1.15, 0.34, 0.115, 0.115, 0.2, metal);
    r.add('cylinder', 0xf5943a, 0, 1.15, 0.335, 0.1, 0.014, 0.1, { glow: 0.8 }, right);
    r.rod(brass, [-0.24, 1.12, 0.36], [0.24, 1.12, 0.36], 0.013, metal);
    r.box(brass, 0, 0.88, 0.39, 0.3, 0.035, 0.18, metal, 0.35);
    r.turn('funnel', brass, 0, 1.5, -0.05, 0.29, 0.34, metal);
    r.turn('cylinder', 0x40210f, 0, 1.8, -0.05, 0.25, 0.012, plaster);
    // Cooling tray catches the roasted beans.
    r.turn('cylinder', brass, 0.12, 0.62, 0.72, 0.36, 0.13, metal);
    r.turn('cylinder', 0x3b1d11, 0.12, 0.745, 0.72, 0.33, 0.012, plaster);
    for (let i = 0; i < 70; i++) {
      const a = i * 2.4;
      const d = Math.sqrt((i + 0.5) / 70) * 0.31;
      r.add('bead', pick([0x4a2514, 0x34170c, 0x5b3019]), 0.12 + Math.cos(a) * d, 0.76, 0.72 + Math.sin(a) * d, 0.024, 0.014, 0.017, enamel, 0, a);
    }
    r.turn('cylinder', iron, 0.12, 0, 0.72, 0.06, 0.62, enamel);
    r.turn('cylinder', 0x3a3a42, -0.1, 1.45, -0.42, 0.085, 1.35, { gloss: 0.6 });
    r.turn('cylinder', copper, 0.18, 1.45, -0.42, 0.1, 1.35, metal);
    for (const h of [1.75, 2.15]) r.add('ring', brass, 0.18, h, -0.42, 0.1, 0.1, 0.13, metal, right);
  });
}

function espressoMachine(r, x, y, z) {
  r.at(x, y, z, 0, () => {
    r.box(0x54585f, 0, 0.06, 0, 0.86, 0.09, 0.42, metal);
    r.box(steel, 0, 0.23, -0.1, 0.8, 0.26, 0.24, metal);
    r.box(0x394049, 0, 0.41, 0, 0.9, 0.16, 0.44, { gloss: 0.7 });
    r.box(steel, 0, 0.41, 0.222, 0.86, 0.1, 0.012, metal);
    r.box(steel, 0, 0.5, 0, 0.9, 0.025, 0.44, metal);
    for (const s of [-1, 1]) {
      r.rod(steel, [s * 0.41, 0.36, 0.16], [s * 0.41, 0.12, 0.22], 0.01, metal);
      r.add('cylinder', iron, s * 0.45, 0.42, 0.1, 0.04, 0.04, 0.04, plain, 0, 0, -s * right);
    }
    for (const dx of [-0.26, 0, 0.26]) {
      r.turn('cylinder', steel, dx, 0.27, 0.12, 0.045, 0.07, metal);
      r.turn('cylinder', brass, dx, 0.245, 0.12, 0.05, 0.03, metal);
      r.rod(0x24191a, [dx, 0.255, 0.15], [dx, 0.24, 0.34], 0.017, enamel);
      cup(r, dx, 0.108, 0.13, { saucer: false, size: 0.85 });
      for (let i = -1; i < 2; i++) r.ball(i ? 0xf6d9a4 : 0xf07a32, dx + i * 0.05, 0.41, 0.232, 0.013, 0.013, 0.01, { glow: 0.6 });
    }
    spread(6, -0.35, 0.35, (px, i) => cup(r, px, 0.513, 0.05 - 0.1 * (i % 2), { saucer: false, turn: i }));
  });
}

function portEspresso(r) {
  r.shell({ wall: 0xc9763f, posts: false, trim: 0x57301e, floor: 0xcfb28a, checks: true, lower: 0x5d2526 });
  roaster(r, -2.15, -1.55);
  // Bean sacks beside the roaster.
  for (const [x, z, h] of [[-2.55, -0.45, 0.4], [-2.15, -0.38, 0.34]]) {
    r.box(walnut, x, floorY + 0.36, z, 0.42, 0.72, 0.42, planks);
    r.turn('sack', 0xc79c64, x, floorY + 0.72, z, 0.19, h, plaster);
    r.turn('cylinder', 0x3b1d11, x, floorY + 0.72 + h * 0.93, z, 0.14, 0.02, plaster);
  }
  const top = floorY + 0.92;
  r.box(0x5d2526, -0.1, floorY + 0.45, -0.75, 2.9, 0.88, 0.6, planks);
  r.box(0xb98350, -0.03, top, -0.72, 3.14, 0.055, 0.74, { kind: 1, gloss: 0.4 });
  const y = top + 0.028;
  jar(r, -1.32, y, -0.55, { radius: 0.11, h: 0.33 });
  jar(r, -1.05, y, -0.6, { radius: 0.11, h: 0.33, fill: 0x4d2814 });
  jar(r, -0.8, y, -0.54, { radius: 0.092, h: 0.28, fill: 0x2a130c });
  espressoMachine(r, -0.2, y, -0.86);
  spread(3, -0.46, 0.08, (x, i) => cup(r, x, y, -0.47, { turn: -0.3 * i, size: 1.05 }));
  r.turn('plate', cream, 1.14, y + 0.17, -0.6, 0.2, 0.035, china);
  r.turn('bottle', cream, 1.14, y, -0.6, 0.08, 0.19, china);
  for (let i = 0; i < 6; i++) r.ball(0xd58a3c, 1.14 + Math.cos(i * 1.05) * 0.09, y + 0.235, -0.6 + Math.sin(i * 1.05) * 0.09, 0.05, 0.034, 0.05, bread);
  r.turn('dome', 0xffeed4, 1.14, y + 0.2, -0.6, 0.165, 0.2, glass);
  r.ball(0xffeed4, 1.14, y + 0.42, -0.6, 0.025, 0.025, 0.025, glass);
  // Back bar.
  r.box(0x4a2a1c, -0.55, 1.62, -2.42, 2.7, 2.78, 0.1, planks);
  r.box(walnut, -0.55, floorY + 0.45, -2.1, 2.6, 0.9, 0.5, planks);
  r.box(0xa86a3b, -0.55, floorY + 0.92, -2.1, 2.66, 0.05, 0.56, wood);
  shelves(r, -1.2, -2.24, 1.25, 1.42, 0.26, [0.34, 0.72, 1.08], (a, b, h, z, i) => {
    spread(6, a + 0.1, b - 0.1, (x) => (i === 1 ? cup(r, x, h, z, { color: 0xc9b08c }) : canister(r, x, h, z, { color: i ? 0x8a4a2a : 0x6a6f6c, h: 0.21 })));
  }, { y: 1.2 });
  shelves(r, 0.12, -2.24, 1.3, 1.42, 0.26, [0.34, 0.72, 1.08], (a, b, h, z, i) => {
    spread(6, a + 0.1, b - 0.1, (x) => (i ? canister(r, x, h, z, { color: i > 1 ? brass : steel, h: 0.2 }) : mug(r, x, h, z)));
  }, { y: 1.2 });
  spread(4, -1.62, -0.85, (x) => bowls(r, x, 1.18, -2.1, 2, { size: 0.075, band: 0x7d3730 }));
  kettle(r, -0.35, 1.18, -2.06, { color: copper });
  r.leftWall(() => {
    framed(r, 0.75, 1.92, 0.46, 0.42, art.mountain);
    r.box(oak, 1.6, 1.62, 0.13, 0.75, 0.04, 0.24, wood);
    spread(4, 1.34, 1.86, (x, i) => canister(r, x, 1.64, 0.13, { radius: 0.065, h: i % 2 ? 0.17 : 0.23, color: i % 2 ? copper : brass }));
  });
  // Café tables behind the double doors.
  table(r, 1.6, -1.45, { radius: 0.36 });
  bentwoodChair(r, 1.2, -1.75, 0.75);
  bentwoodChair(r, 2.05, -1.72, -0.75);
  cup(r, 1.52, floorY + 0.725, -1.38);
  vaseOf(r, 1.74, floorY + 0.725, -1.55, { colors: [0xd64531, 0xf3b69b], h: 0.16, spreadBy: 0.07, count: 6, size: 0.042 }, { radius: 0.04, h: 0.13 });
  table(r, 1.45, -3.1, { radius: 0.36 });
  bentwoodChair(r, 0.95, -3.15, right);
  bentwoodChair(r, 1.98, -3.1, -right);
  cup(r, 1.38, floorY + 0.725, -3.0);
  r.at(-2.34, 0, -4, 0, () => {
    framed(r, 3.75, 1.92, 0.42, 0.58, art.church);
    sconce(r, 3.2, 2.14, 0.17, 0.6);
    sconce(r, 4.3, 2.14, 0.17);
  });
  r.rightWall(() => {
    framed(r, 1.35, 1.92, 0.36, 0.42, art.village);
    framed(r, 2.5, 1.92, 0.36, 0.48, art.crane);
    sconce(r, 1.92, 2.18, 0.17, 0.75);
    r.box(0x6b2b2a, 2.0, floorY + 0.42, 0.28, 2.6, 0.1, 0.4, leather);
    r.box(walnut, 2.0, floorY + 0.19, 0.28, 2.6, 0.36, 0.36, planks);
    r.box(0x6b2b2a, 2.0, floorY + 0.74, 0.06, 2.6, 0.5, 0.08, leather);
  });
  r.plate(windowLettering('COFFEE', 'Limelight', 150), -0.88, 2.08, -0.05, 1.86, 0.7, 0, true);
  const cone = { color: 0xf5c878, size: 0.24, lit: 0.85 };
  pendant(r, -2.1, 2.34, -0.72, { ...cone, power: 1.2 });
  pendant(r, 0.32, 2.34, -0.72, { ...cone, power: 1.2 });
  pendant(r, 1.6, 2.3, -2.3, { shade: 'globe', size: 0.24, power: 1.25 });
}

function aoiBooks(r) {
  r.shell({ wall: 0x47695a, trim: 0x4d3322, lower: 0x4d3322, floor: 0x6e4730 });
  const tall = { color: 0x5b3822 };
  const levels = [0.08, 0.44, 0.8, 1.16, 1.52, 1.88];
  const fill = (a, b, h, z) => books(r, a, b, h, z, { h: 0.29 });
  r.leftWall(() => {
    shelves(r, 1.02, 0.17, 1.35, 2.25, 0.3, levels, fill, tall);
    shelves(r, 2.55, 0.17, 1.55, 2.25, 0.3, levels, fill, tall);
    // Rolling ladder.
    for (const s of [-1, 1]) r.rod(oak, [1.72 + s * 0.2, floorY, 0.85], [1.72 + s * 0.17, 2.42, 0.33], 0.022, wood);
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      r.rod(oak, [1.53 + t * 0.03, floorY + t * 2.19, 0.85 - t * 0.52], [1.91 - t * 0.03, floorY + t * 2.19, 0.85 - t * 0.52], 0.016, wood);
    }
  });
  r.rightWall(() => {
    shelves(r, 1.15, 0.17, 1.5, 2.25, 0.3, levels, fill, tall);
    framed(r, 2.5, 1.85, 0.5, 0.6, art.crane);
    // A quiet chair by the door.
    r.at(2.55, floorY, 0.5, 0.35, () => {
      const cloth = 0x47655f;
      r.box(cloth, 0, 0.32, 0, 0.62, 0.2, 0.6, leather);
      r.box(cloth, 0, 0.68, -0.27, 0.62, 0.66, 0.14, leather, -0.14);
      for (const s of [-1, 1]) {
        r.box(cloth, s * 0.34, 0.42, 0.02, 0.12, 0.38, 0.62, leather);
        for (const z of [-0.24, 0.26]) r.box(walnut, s * 0.3, 0.1, z, 0.05, 0.2, 0.05, wood);
      }
      r.box(0xd89d54, 0.05, 0.55, -0.13, 0.34, 0.3, 0.1, plaster, -0.3, 0, 0.12);
    });
  });
  r.at(-2.34, 0, -4, 0, () => {
    shelves(r, 0.72, 0.18, 1.3, 2.25, 0.3, levels, fill, tall);
    shelves(r, 3.92, 0.18, 1.3, 2.25, 0.3, levels, fill, tall);
    framed(r, 2.3, 1.98, 0.5, 0.56, art.fuji);
    drawers(r, 2.3, 0.26, 1.35, 0.86, 0.42, 3, 2);
    bookStack(r, 1.95, floorY + 0.885, 0.28, 5);
    tableLamp(r, 2.72, floorY + 0.885, 0.26, { scale: 1.1, power: 0.6 });
  });
  // Low double-sided case in the middle of the shop.
  shelves(r, -0.35, -1.95, 1.7, 1.12, 0.32, [0.08, 0.42, 0.76], fill, tall);
  spread(5, -1.0, 0.3, (x, i) => (i % 2 ? bookStack(r, x, floorY + 1.145, -1.95, 3) : books(r, x - 0.14, x + 0.14, floorY + 1.145, -1.95, { h: 0.25 })));
  // Display tables at the window.
  for (const [x, w] of [[-1.55, 2.15], [1.0, 1.05]]) {
    r.box(walnut, x, floorY + 0.31, -0.42, w, 0.62, 0.48, planks);
    r.box(oak, x, floorY + 0.64, -0.42, w + 0.06, 0.045, 0.54, wood);
  }
  const y = floorY + 0.665;
  bookStack(r, -2.4, y, -0.38, 7);
  books(r, -2.18, -1.9, y, -0.42, { h: 0.32, thick: 0.055 });
  // A pile of oversized atlases makes a warm bed at the end of the window.
  const atlasX = -1.675;
  [0x73403b, 0x34595e, 0xbd8343, 0x563e43, 0x536952].forEach((color, i) => {
    r.at(atlasX, y + i * 0.057, -0.395, Math.sin(i * 2.8) * 0.075, () => {
      r.box(color, 0, 0.0285, 0, 0.469, 0.057, 0.335);
      r.box(0xf0d3a4, 0.003, 0.029, 0.004, 0.445, 0.041, 0.334);
    });
  });
  bookCat(r, atlasX, y + 0.285, -0.395);
  [art.village, art.maple].forEach((crop, i) => {
    const x = -1.22 + i * 0.4;
    r.box(cream, x, y + 0.21, -0.4, 0.33, 0.41, 0.045, plain, -0.2);
    r.print(crop, x, y + 0.215, -0.372, 0.3, 0.37, { rx: -0.2 });
  });
  spread(2, -1.24, -0.84, (x) => {
    r.box(0xeedfc0, x, y + 0.02, -0.21, 0.24, 0.03, 0.15);
    r.box(pick([0x9a4633, 0x3e6377]), x, y + 0.038, -0.21, 0.25, 0.008, 0.155);
  });
  bookStack(r, 0.68, y, -0.4, 6);
  r.box(cream, 1.02, y + 0.2, -0.42, 0.32, 0.39, 0.045, plain, -0.2, -0.15);
  r.print(art.covers[2], 1.02, y + 0.205, -0.392, 0.29, 0.35, { rx: -0.2, ry: -0.15 });
  bookStack(r, 1.36, y, -0.4, 4);
  const pan = { color: 0xf4dca6, size: 0.29, lit: 0.8 };
  pendant(r, -1.6, 2.36, -1.15, { ...pan, power: 1.35 });
  pendant(r, 0.45, 2.36, -1.15, { ...pan, power: 1.35 });
  pendant(r, 1.35, 2.32, -2.6, { ...pan, power: 1.2 });
  pendant(r, -1.1, 2.32, -3.0, { ...pan, power: 0.9 });
}

function mugiBakery(r) {
  r.shell({ wall: 0xe3cfa2, posts: false, trim: 0x5b7c8c, floor: 0xd9bd8c, checks: true, lower: 0x6f909c, ceiling: 0x6a5b48 });
  // Bread shelves on the left of the window, glass cake case on the right.
  const z = -0.5;
  const left = -1.72;
  shelves(r, left, z, 2.1, 1.35, 0.5, [0.08, 0.74, 1.04], null, { color: 0x7a4a2a });
  spread(6, left - 0.84, left + 0.84, (x) => buns(r, x, floorY + 0.76, z + 0.04, { w: 0.27, color: pick([0xd98a3c, 0xe09a45, 0xc87830]) }));
  spread(6, left - 0.84, left + 0.84, (x, i) => {
    if (i % 3 === 1) {
      for (let k = 0; k < 4; k++) r.add('loaf', 0xd3873c, x - 0.09 + k * 0.06, floorY + 1.1, z + 0.05, 0.075, 0.09, 0.075, bread, right, 0.4);
    } else buns(r, x, floorY + 1.06, z + 0.04, { w: 0.27, count: 6, color: 0xdd9040 });
  });
  const over = floorY + 1.38;
  r.turn('bucket', 0xa86a35, left - 0.7, over, z, 0.19, 0.24, woven);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    r.add('loaf', 0xd58b3e, left - 0.7 + Math.cos(a) * 0.09, over + 0.34, z + Math.sin(a) * 0.08, 0.075, vary(0.3, 0.12), 0.075, bread, Math.sin(a) * 0.17, 0, -Math.cos(a) * 0.17);
  }
  r.turn('plate', 0xa86a35, left - 0.12, over, z, 0.24, 0.06, woven);
  r.ball(0xdb9a55, left - 0.12, over + 0.13, z, 0.2, 0.13, 0.18, bread);
  for (let i = -1; i < 2; i++) r.box(0xf3d9a8, left - 0.12 + i * 0.085, over + 0.25 - Math.abs(i) * 0.025, z + 0.02, 0.014, 0.012, 0.22, plain, 0, 0.35);
  buns(r, left + 0.36, over, z, { w: 0.28, count: 6 });
  r.turn('cylinder', 0x4d5a4a, left + 0.82, over, z, 0.1, 0.05, enamel);
  r.add('cylinder', 0x4d5a4a, left + 0.82, over + 0.2, z - 0.05, 0.14, 0.09, 0.14, enamel, right);
  r.add('cylinder', cream, left + 0.82, over + 0.2, z + 0.042, 0.12, 0.004, 0.12, plain, right);
  r.rod(0xa52f22, [left + 0.82, over + 0.2, z + 0.052], [left + 0.87, over + 0.28, z + 0.052], 0.006);
  r.turn('plate', steel, left + 0.82, over + 0.36, z, 0.15, 0.03, metal);
  r.rod(steel, [left + 0.82, over + 0.3, z], [left + 0.82, over + 0.36, z], 0.016, metal);
  const cx = 0.4;
  r.box(0x7a4a2a, cx, floorY + 0.36, z, 1.82, 0.72, 0.56, planks);
  r.box(steel, cx, floorY + 0.735, z, 1.86, 0.035, 0.58, metal);
  r.box(0xd9e2dc, cx, floorY + 1.06, z - 0.01, 1.74, 0.018, 0.44, { gloss: 0.7 });
  r.box(0x9a5f35, cx, floorY + 1.4, z - 0.02, 1.88, 0.045, 0.54, wood);
  for (const s of [-1, 1]) {
    r.box(steel, cx + s * 0.9, floorY + 1.07, z + 0.25, 0.03, 0.65, 0.03, metal);
    r.box(steel, cx + s * 0.9, floorY + 1.07, z - 0.25, 0.03, 0.65, 0.03, metal);
  }
  r.box(0xffdf9f, cx, floorY + 1.368, z + 0.2, 1.7, 0.016, 0.03, glow);
  r.box(0xffeed6, cx, floorY + 1.07, z + 0.255, 1.76, 0.62, 0.006, glass);
  const berries = [0xc62b24, 0xd8402f];
  cake(r, cx - 0.58, floorY + 1.07, z, { color: 0xf4e3c4, fruit: berries, layers: 2, radius: 0.18, h: 0.13 });
  cake(r, cx, floorY + 1.07, z, { color: 0x4a2416, top: 0x37180f, radius: 0.18, h: 0.13 });
  cake(r, cx + 0.58, floorY + 1.07, z, { color: 0xfaeed8, fruit: [0xf0a99c], radius: 0.18, h: 0.14 });
  cake(r, cx - 0.58, floorY + 0.755, z, { color: 0xcf8a3f, fruit: [0xe99a2e, 0x46599f, 0xc62b24, 0x7c9d44], radius: 0.18, h: 0.08 });
  lastBuns(r, cx, floorY + 0.755, z);
  r.add('loaf', 0xe0a24c, cx + 0.58, floorY + 0.87, z, 0.2, 0.17, 0.2, bread, 0, 0, right);
  const upon = floorY + 1.424;
  // A shelf for trays, along the baker's side of the counters.
  r.box(oak, -0.65, floorY + 1.155, -0.93, 3.4, 0.035, 0.3, wood);
  canister(r, cx + 0.12, upon, z, { radius: 0.1, h: 0.13, color: cream, finish: china });
  canister(r, cx + 0.82, upon, z, { radius: 0.095, h: 0.19, color: cream, finish: china });
  // Cash register.
  r.at(cx + 0.45, upon, z, 0, () => {
    r.box(0x86532d, 0, 0.05, 0, 0.44, 0.1, 0.36, wood);
    r.box(brass, 0, 0.17, -0.03, 0.38, 0.16, 0.26, metal);
    r.box(brass, 0, 0.32, -0.08, 0.34, 0.12, 0.1, metal);
    r.box(cream, 0, 0.32, -0.027, 0.26, 0.06, 0.008);
    for (let i = 0; i < 12; i++) r.ball(i % 4 === 3 ? 0xa52f22 : cream, -0.12 + (i % 4) * 0.08, 0.14 + Math.floor(i / 4) * 0.045, 0.11, 0.022, 0.016, 0.016, china);
  });
  // Oven, prep table and tins.
  r.at(-2.34, 0, -4, 0, () => {
    r.box(0x8d4e35, 1.35, floorY + 0.95, 0.4, 1.75, 1.9, 0.72, tiles);
    r.box(iron, 1.35, floorY + 1.0, 0.77, 1.1, 0.52, 0.04, enamel);
    r.box(0xf88a2e, 1.35, floorY + 1.02, 0.795, 0.86, 0.28, 0.012, { glow: 0.9 });
    for (let i = -3; i <= 3; i++) r.box(iron, 1.35 + i * 0.13, floorY + 1.02, 0.803, 0.02, 0.29, 0.012);
    r.rod(brass, [0.85, floorY + 1.33, 0.86], [1.85, floorY + 1.33, 0.86], 0.018, metal);
    r.box(oak, 1.35, floorY + 1.92, 0.42, 1.86, 0.06, 0.82, wood);
    shelves(r, 3.5, 0.18, 1.75, 1.35, 0.3, [0.1, 0.5, 0.9], (a, b, h, sz) => {
      spread(6, a + 0.14, b - 0.14, (x) => canister(r, x, h, sz, { radius: vary(0.095, 0.12), h: vary(0.2, 0.2), color: pick([cream, 0xe5d8bb, 0xbccac5]), finish: china }));
    }, { y: 1.25 });
    r.box(oak, 3.5, floorY + 0.82, 0.36, 1.85, 0.06, 0.62, wood);
    r.box(0x7a4a2a, 3.5, floorY + 0.4, 0.3, 1.7, 0.78, 0.46, planks);
    r.add('loaf', cream, 3.4, floorY + 0.9, 0.45, 0.075, 0.34, 0.075, wood, 0, 0, right);
    r.ball(0xf0dcb4, 3.95, floorY + 0.9, 0.42, 0.14, 0.08, 0.12, plaster);
  });
  r.leftWall(() => {
    framed(r, 1.5, 1.95, 0.42, 0.4, art.cake);
    spread(4, 2.15, 3.2, (x, i) => {
      const s = 0.13 + 0.03 * (i % 2);
      r.add('cylinder', copper, x, 1.9 + 0.12 * (i % 2), 0.03, s, 0.07, s, metal, right);
      r.add('ring', brass, x, 1.9 + 0.12 * (i % 2), 0.1, s * 0.62, s * 0.62, 0.1, metal);
      r.rod(iron, [x, 1.9 + 0.12 * (i % 2) + s, 0.03], [x, 2.24, 0.03], 0.008);
    });
  });
  r.rightWall(() => {
    shelves(r, 1.5, 0.2, 1.4, 1.95, 0.34, [0.12, 0.55, 0.98, 1.42], (a, b, h, sz) => {
      spread(3, a + 0.2, b - 0.2, (x) => buns(r, x, h, sz, { w: 0.3, count: 6, label: false }));
    });
    framed(r, 2.9, 1.9, 0.46, 0.4, art.cake);
  });
  table(r, 1.75, -1.75, { radius: 0.3 });
  vaseOf(r, 1.75, floorY + 0.725, -1.75, { colors: [0xf6d777, 0xfbf0d8], h: 0.2, spreadBy: 0.1, count: 9, size: 0.045 }, { radius: 0.05, h: 0.15 });
  const scallop = { color: 0xfbe0a0, size: 0.31, lit: 0.85 };
  pendant(r, -1.6, 2.3, -0.75, { ...scallop, power: 1.0 });
  pendant(r, 0.4, 2.3, -0.75, { ...scallop, power: 1.0 });
  pendant(r, 1.3, 2.34, -2.4, { ...scallop, power: 1.3 });
  pendant(r, -1.1, 2.4, -2.3, { ...scallop, power: 0.95 });
}

export function disc(r, x, y, z, size, label, flat = false) {
  const tilt = flat ? 0 : right;
  r.add('cylinder', 0x17161b, x, y, z, size, 0.01, size, { gloss: 0.12 }, tilt);
  for (const s of [0.55, 0.72, 0.88]) {
    r.add('ring', 0x26252b, x, y + (flat ? 0.01 : 0), z + (flat ? 0 : 0.01), size * s, size * s, 0.02, plain, flat ? right : 0);
  }
  r.add('cylinder', label, x, y, z, size * 0.34, 0.016, size * 0.34, plain, tilt);
}

export function crate(r, x, y, z, w, crop, count = 9) {
  r.box(oak, x, y + 0.02, z, w, 0.035, 0.52, wood);
  for (const s of [-1, 1]) r.box(oak, x + s * (w / 2 - 0.012), y + 0.13, z, 0.024, 0.24, 0.52, wood);
  r.box(oak, x, y + 0.09, z + 0.255, w, 0.13, 0.024, wood);
  const size = w - 0.075;
  for (let i = 0; i < count; i++) {
    const last = i === count - 1;
    const pz = z - 0.2 + (i * 0.36) / count;
    const color = pick([0xd9c49c, 0xc96a3e, 0x54788a, 0x2f3b46, 0xb93f2e, 0xe2d5b6, 0x8b5b7a]);
    r.box(last ? cream : color, x + (last ? 0 : (random() - 0.5) * 0.02), y + 0.05 + size / 2 + (last ? 0 : random() * 0.03), pz, size, size, 0.012, plain, -0.16);
    if (last) r.print(crop, x, y + 0.05 + size / 2, pz + 0.011, size - 0.02, size - 0.02, { rx: -0.16 });
  }
}

function soraRecords(r) {
  r.shell({ wall: 0x5d5487, posts: false, trim: 0x2d2a45, lower: 0x39345c, ceiling: 0x25233a, floor: 0x8a5a36 });
  const y = floorY + 0.68;
  // Front row of record crates in the window.
  r.box(walnut, -0.98, floorY + 0.33, -0.5, 3.6, 0.66, 0.62, planks);
  r.box(oak, -0.98, y - 0.01, -0.5, 3.66, 0.045, 0.66, wood);
  art.covers.forEach((crop, i) => crate(r, -2.42 + i * 0.68, y + 0.012, -0.46, 0.6, crop));
  r.at(0.68, 0, 0, 0, () => records(r, -0.02, 0.2, y + 0.012, -0.5, { h: 0.46 }));
  // Browsing island and listening table.
  r.box(walnut, -1.1, floorY + 0.36, -1.95, 2.0, 0.72, 0.62, planks);
  spread(3, -1.78, -0.42, (x, i) => crate(r, x, floorY + 0.73, -1.95, 0.6, art.covers[(i * 2 + 1) % 5], 12));
  r.leftWall(() => {
    r.box(0xb98350, 1.0, 1.9, 0.02, 1.0, 1.1, 0.03, wood);
    disc(r, 0.8, 2.08, 0.05, 0.24, 0xd8593a);
    disc(r, 1.26, 1.78, 0.05, 0.22, 0xe2a53c);
    shelves(r, 2.8, 0.19, 1.95, 2.2, 0.34, [0.08, 0.5, 0.92, 1.34, 1.76], (a, b, h, z) => records(r, a, b, h, z - 0.01), { color: 0x65402a });
  });
  r.at(-2.34, 0, -4, 0, () => {
    drawers(r, 2.05, 0.3, 2.1, 0.78, 0.5, 2, 3);
    const top = floorY + 0.805;
    // Hi-fi: receiver, turntable with its lid open, speakers and a lamp.
    r.box(walnut, 1.35, top + 0.14, 0.32, 0.56, 0.27, 0.32, wood);
    r.box(0xd8bd8b, 1.35, top + 0.08, 0.485, 0.52, 0.11, 0.012, metal);
    r.box(0x23262b, 1.35, top + 0.2, 0.485, 0.52, 0.1, 0.012, enamel);
    r.box(0xf5a24a, 1.35, top + 0.2, 0.494, 0.2, 0.04, 0.005, { glow: 0.8 });
    spread(4, 1.16, 1.54, (x) => r.add('cylinder', brass, x, top + 0.08, 0.49, 0.027, 0.026, 0.027, metal, right));
    r.box(0x6b2f22, 2.15, top + 0.07, 0.3, 0.62, 0.14, 0.44, leather);
    r.box(0x6b2f22, 2.15, top + 0.35, 0.08, 0.62, 0.42, 0.05, leather, -0.18);
    r.turn('cylinder', steel, 2.1, top + 0.14, 0.3, 0.19, 0.018, metal);
    r.rod(steel, [2.39, top + 0.18, 0.16], [2.24, top + 0.185, 0.36], 0.009, metal);
    r.turn('cylinder', brass, 2.39, top + 0.14, 0.16, 0.03, 0.05, metal);
    tableLamp(r, 2.85, top, 0.3, { scale: 1.45, power: 0.95 });
    framed(r, 2.1, 1.98, 0.84, 0.66, art.mountain, { color: 0x8a5a36 });
    framed(r, 1.15, 2.05, 0.34, 0.34, art.covers[3]);
    for (const x of [0.55, 3.55]) {
      r.box(walnut, x, floorY + 0.52, 0.3, 0.46, 1.04, 0.38, wood);
      r.box(0x2b2320, x, floorY + 0.52, 0.495, 0.39, 0.95, 0.012, plaster);
      for (const [h, s] of [[0.3, 0.16], [0.66, 0.1], [0.86, 0.05]]) {
        r.add('ring', brass, x, floorY + h, 0.51, s, s, 0.12, metal);
        r.add('cylinder', 0x4b3b34, x, floorY + h, 0.5, s, 0.012, s, enamel, right);
        r.ball(0x1d1a1c, x, floorY + h, 0.512, s * 0.35, s * 0.35, 0.02, enamel);
      }
    }
    framed(r, 3.55, 2.0, 0.42, 0.42, art.covers[1]);
  });
  r.rightWall(() => {
    shelves(r, 1.75, 0.19, 2.2, 2.2, 0.34, [0.5, 0.92, 1.34, 1.76], (a, b, h, z) => records(r, a, b, h, z - 0.01), { color: 0x65402a });
    r.box(0x65402a, 1.75, floorY + 0.26, 0.2, 2.16, 0.46, 0.36, planks);
    framed(r, 3.35, 1.95, 0.42, 0.42, art.covers[4]);
  });
  // A crate table inside the doors.
  r.box(walnut, 1.02, floorY + 0.36, -1.5, 0.72, 0.72, 0.6, planks);
  crate(r, 1.02, floorY + 0.73, -1.5, 0.62, art.covers[2], 12);
    const ball = { shade: 'globe', size: 0.32 };
  pendant(r, -1.75, 2.36, -1.15, { ...ball, power: 1.25 });
  pendant(r, 0.0, 2.36, -1.4, { ...ball, power: 1.25 });
  pendant(r, 1.55, 2.36, -1.95, { ...ball, power: 1.35 });
}

export const interiors = [
  moriCoffee,
  namiBarber,
  hanaFlowers,
  yoruRamen,
  portEspresso,
  aoiBooks,
  mugiBakery,
  soraRecords,
];

export function furnish(room, index) {
  seed = 4211 + index * 977;
  interiors[index](room);
  stories[index](room);
  staff[index](room);
}
