import * as THREE from 'three';
import { art, bentwoodChair, books, buns, bucketOf, crate, leaves, roundStool, table, vaseOf } from './interiors.js';
import {
  banner,
  japaneseSign,
  letterboard,
  menuBoard,
  neon,
  paint,
  paintedSign,
  poster,
  roundSign,
  type,
} from './paint.js';
import { bread, china, enamel, floral, glass, glow, metal, plain, planks, plaster, wood, woven } from './rooms.js';

const { PI } = Math;
const half = PI / 2;
const ink = 0x17212d;
const timber = 0x3a3033;
const ground = 0.21;

// Signs, awnings and lamps for the western shops. k holds the street's drawing tools.
function parts(k) {
  function sign(map, x, y, z, w, h, tint = 0xffffff) {
    const item = k.panel(new THREE.MeshBasicMaterial({ map, color: tint }), x, y, z, w, h);
    return item;
  }
  const fascia = (map, w, y = 3.17, h = 0.36) => sign(map, 0, y, 0.246, w, h);
  function awning(map, x, w, { y = 2.98, out = 0.92, drop = 0.46, flap = 0.2, frame = ink } = {}) {
    const cloth = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.5, emissive: 0x3a2a1c });
    const slope = Math.hypot(out, drop);
    k.panel(cloth, x, y - drop / 2, 0.12 + out / 2, w, slope, Math.atan2(drop, out) - half, 0, [0, 0, 1, 0.76]);
    k.panel(cloth, x, y - drop - flap / 2, 0.12 + out, w, flap, 0, 0, [0, 0.76, 1, 0.24]);
    k.pole(frame, x, y - drop, 0.11 + out, 0.016, w, 0, half);
    for (const s of [-1, 1]) {
      const cx = x + (s * w) / 2;
      k.box(frame, cx, y - drop / 2 - 0.02, 0.12 + out / 2, 0.022, 0.022, slope, Math.atan2(drop, out));
      k.box(frame, cx, y - drop, 0.12 + out / 2, 0.022, 0.022, out);
    }
  }

  /* Lamps, one kind for each shop */
  function gooseneck(x, y = 3.62, color = 0x2c4a45) {
    k.pole(color, x, y, 0.32, 0.016, 0.5, half);
    k.pole(color, x, y - 0.05, 0.57, 0.016, 0.12);
    k.add(k.cone, color, x, y - 0.13, 0.57, 0.15, 0.13, 0.15);
    k.lamp(0xffd894, x, y - 0.2, 0.57, 0.075, 0.05, 0.075);
    k.bloom(x, y - 0.24, 0.62, 0.95);
    k.pool(x, 0.9, 1.5, 1.2);
  }
  function globeLamp(x, y, z = 0.3, color = 0xb98a3d) {
    k.pole(color, x, y - 0.17, z / 2 + 0.05, 0.016, z, half);
    k.pole(color, x, y - 0.13, z + 0.04, 0.05, 0.07);
    k.lamp(0xffe1a6, x, y, z + 0.04, 0.115, 0.125, 0.115);
    k.bloom(x, y, z + 0.18, 1.15);
    k.pool(x, 0.7, 1.6, 1.2);
  }
  function coachLamp(x, y) {
    k.box(ink, x, y + 0.1, 0.24, 0.035, 0.035, 0.24);
    k.box(0xffca78, x, y - 0.03, 0.34, 0.13, 0.2, 0.13, 0, 0, 0, k.lightMaterial);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) k.box(ink, x + dx * 0.07, y - 0.03, 0.34 + dz * 0.07, 0.016, 0.23, 0.016);
    k.box(ink, x, y - 0.15, 0.34, 0.17, 0.03, 0.17);
    k.add(k.cone, ink, x, y + 0.13, 0.34, 0.13, 0.12, 0.13);
    k.bloom(x, y, 0.48, 1.2);
    k.pool(x, 0.7, 1.6, 1.2);
  }
  function bulbs(from, to, y, z, count, sag = 0) {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = from + (to - from) * t;
      const dip = sag * Math.abs(Math.sin(t * PI * 4));
      k.lamp(0xffdf9d, x, y - dip, z, 0.032, 0.038, 0.032);
    }
  }
  // Bulbs that light in turn, for a bar that wants to be seen.
  function chase(r, from, to, y, z, count) {
    const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial(), count);
    const at = new THREE.Matrix4();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      at.makeScale(0.034, 0.04, 0.034).setPosition(from + ((to - from) * i) / (count - 1), y, z);
      lights.setMatrixAt(i, at);
    }
    lights.applyMatrix4(k.local);
    lights.frustumCulled = false;
    k.scene.add(lights);
    r.actions.push((time) => {
      for (let i = 0; i < count; i++) {
        const wave = Math.max(0, Math.sin(time * 2.6 - i * ((2 * PI) / 6.5))) ** 2;
        lights.setColorAt(i, color.set(0xffcf80).multiplyScalar(0.42 + 0.85 * wave));
      }
      lights.instanceColor.needsUpdate = true;
    });
  }
  function glowSign(map, x, y, z, w, h) {
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    return k.panel(material, x, y, z, w, h);
  }
  return { sign, fascia, awning, gooseneck, globeLamp, coachLamp, bulbs, chase, glowSign };
}

/* Things on the pavement, drawn with the room tools so they share its detail. */

function easel(r, map, x, z, w, h, ry = 0, frame = 0x8a5835) {
  r.at(x, ground, z, ry, () => {
    const tilt = -0.17;
    for (const s of [-1, 1]) r.rod(frame, [(s * w) / 2, 0, 0.17], [s * w * 0.32, h + 0.42, -0.03], 0.022, wood);
    r.rod(frame, [0, 0, -0.3], [0, h + 0.36, -0.05], 0.02, wood);
    r.box(frame, 0, 0.27, 0.15, w + 0.12, 0.04, 0.09, wood);
    r.box(frame, 0, 0.31 + h / 2, 0.075, w + 0.07, h + 0.07, 0.03, wood, tilt);
    const face = r.plate(map, 0, 0.31 + h / 2, 0.094, w, h);
    face.matrix.multiply(new THREE.Matrix4().makeRotationX(tilt));
  });
}
function sandwichBoard(r, map, x, z, w, h, color, ry = 0) {
  r.at(x, ground, z, ry, () => {
    for (const s of [-1, 1]) r.box(color, 0, h / 2 + 0.05, s * 0.15, w + 0.1, h + 0.12, 0.035, enamel, -s * 0.16);
    const face = r.plate(map, 0, h / 2 + 0.05, 0.171, w, h);
    face.matrix.multiply(new THREE.Matrix4().makeRotationX(-0.16));
  });
}
function planter(r, x, z, radius, color, h = radius * 1.6) {
  r.turn('bucket', color, x, ground, z, radius, h, plaster);
  r.turn('cylinder', 0x2f211b, x, ground + h * 0.84, z, radius * 0.9, 0.02, plaster);
  return ground + h * 0.86;
}
function topiary(r, x, z, color) {
  const y = planter(r, x, z, 0.19, color);
  r.rod(0x5a3d28, [x, y, z], [x, y + 0.42, z], 0.022, wood);
  foliageBall(r, x, y + 0.6, z, 0.26, 260, [0x3f6b45, 0x4f7d4d, 0x335a40]);
}
function foliageBall(r, x, y, z, radius, count, colors, squash = 1) {
  r.ball(0x24402f, x, y, z, radius * 0.92, radius * 0.92 * squash, radius * 0.92, plaster);
  for (let i = 0; i < count; i++) {
    const v = 1 - (2 * (i + 0.5)) / count;
    const ring = Math.sqrt(1 - v * v);
    const a = i * 2.39996;
    r.add('leaf', colors[i % colors.length], x + Math.cos(a) * ring * radius * 0.8, y + v * radius * 0.8 * squash, z + Math.sin(a) * ring * radius * 0.8, 0.075, 0.042, 0.06, { gloss: 0.1 }, Math.acos(v) + 0.95, half - a);
  }
}
function cypress(r, x, z, h, color) {
  const y = planter(r, x, z, 0.17, color);
  for (let i = 0; i < 190; i++) {
    const t = i / 190;
    const a = i * 2.39996;
    const radius = 0.17 * Math.sin(PI * Math.min(1, 0.22 + t * 0.78)) ** 0.8;
    r.add('leaf', [0x35593f, 0x44704a, 0x2c4c3a][i % 3], x + Math.cos(a) * radius, y + t * h, z + Math.sin(a) * radius, 0.06, 0.075, 0.06, plain, 0.35, half - a);
  }
  r.turn('cone', 0x213a2c, x, y, z, 0.13, h, plaster);
}
function lavender(r, x, z, color) {
  const y = planter(r, x, z, 0.2, color, 0.26);
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4;
    const d = Math.sqrt(i / 46) * 0.2;
    const top = [x + Math.cos(a) * d * 1.5, y + 0.42 - d * 0.6 + 0.05 * Math.sin(i * 5), z + Math.sin(a) * d * 1.5];
    r.rod(0x6f8a62, [x + Math.cos(a) * d * 0.6, y, z + Math.sin(a) * d * 0.6], top, 0.005);
    r.add('loaf', i % 3 ? 0x8d78c4 : 0xa892da, top[0], top[1] + 0.02, top[2], 0.032, 0.045, 0.032, plaster);
  }
}
function climbing(r, path, colors, seedColor = 0x47714a) {
  path.forEach(([x, y, z = 0.12], i) => {
    if (i) r.rod(0x4e3a2a, [path[i - 1][0], path[i - 1][1], path[i - 1][2] ?? 0.12], [x, y, z], 0.014, wood);
    for (let j = 0; j < 13; j++) {
      const a = i * 1.7 + j * 2.4;
      const d = 0.21 * Math.sqrt(j / 13);
      r.add('leaf', j % 2 ? seedColor : 0x5f8a50, x + Math.cos(a) * d, y + Math.sin(a) * d, z + 0.02, 0.085, 0.06, 0.07, { gloss: 0.1 }, 0.9, a);
      if (j % 4 === 0) r.add('bloom', colors[(i + j) % colors.length], x + Math.cos(a) * d * 1.2, y + Math.sin(a) * d * 1.2, z + 0.075, 0.072, 0.072, 0.072, floral, 1.25, a);
    }
  });
}
function streetBench(r, x, z, w, color, iron) {
  for (let i = 0; i < 4; i++) r.box(color, x, ground + 0.46, z - 0.17 + i * 0.115, w, 0.04, 0.095, wood);
  for (let i = 0; i < 3; i++) r.box(color, x, ground + 0.62 + i * 0.125, z - 0.25 - i * 0.02, w, 0.09, 0.032, wood, -0.13);
  for (const s of [-1, 1]) {
    const cx = x + s * (w / 2 - 0.12);
    for (const dz of [-0.2, 0.2]) r.rod(iron, [cx, ground + 0.45, z + dz * 0.7], [cx, ground, z + dz * 1.15], 0.022, enamel);
    r.rod(iron, [cx, ground + 0.45, z - 0.22], [cx, ground + 0.95, z - 0.31], 0.02, enamel);
    r.add('arch', iron, cx, ground + 0.47, z, 0.19, 0.19, 0.19, enamel, 0, half);
  }
}

/* The eight fronts */

function mori(k, r) {
  // A lantern-lit coffee counter: timber, split curtain and a paper menu.
  const { x, y } = { x: 1.99, y: 2.67 };
  k.box(timber, x, y, 0.81, 1.35, 0.68, 0.14);
  k.panel(new THREE.MeshBasicMaterial({ map: japaneseSign('森 珈琲', 'Mori Coffee', { face: 'Yuji Syuku', size: 112, small: 38 }) }), x, y, 0.886, 1.25, 0.58);
  const menu = menuBoard({
    title: 'Mori Coffee',
    head: 'Yuji Syuku',
    body: 'Klee One',
    small: 32,
    lines: [['Pour over', '3.80'], ['Siphon for two', '7.50'], ['Iced matcha', '4.20'], ['Hojicha latte', '4.00'], ['Mochi', '2.50']],
    note: 'brewed slowly',
    style: 'paper',
  });
  easel(r, menu, -2.86, 1.08, 0.54, 0.74, 0.12, 0x5a3524);
  for (const sx of [-2.13, -1.01, 0.13]) k.stool(sx, 0.93);
  k.luckyCat(-2.42, 1.296, 0.329);
  k.pot(2.87, 0.44, 0.214, true);
  r.porch(-2.6, 2.3, 0.9, 0.6);
}

function barber(k, r) {
  const p = parts(k);
  p.fascia(paintedSign('Dockside Barbers', { back: '#234f4a', ink: '#f7e3b4', shade: '#b8452f', depth: 6, face: 'Holtwood One SC', size: 66, spacing: 2, ends: 'rays' }), 4.4);
  for (const x of [-1.7, 0.1, 1.9]) p.gooseneck(x);
  k.barberPole(r, k.acrossFront(61), 0.3);
  streetBench(r, -0.85, 0.72, 1.9, 0x9a5f38, 0x23302f);
  // The price list hangs on the wall like a proper barber's tariff.
  const prices = menuBoard({
    title: 'Prices',
    head: 'Holtwood One SC',
    body: 'Rye',
    size: 50,
    small: 28,
    lines: [['Skin fade', '18'], ['Scissor cut', '20'], ['Beard trim', '10'], ['Hot towel shave', '22'], ['Under 12s', '12']],
    note: 'walk-ins welcome',
    style: 'cream',
  });
  sandwichBoard(r, prices, 2.5, 1.22, 0.56, 0.8, 0x2c5c57, -0.12);
  topiary(r, -2.75, 0.62, 0x3d4a50);
  topiary(r, 2.85, 0.5, 0x3d4a50);
  r.porch(-0.6, 3, 1, 0.8);
}

function florist(k, r) {
  const p = parts(k);
  const iron = 0x2c2e27;
  // The glasshouse glows from inside.
  for (const [x, y, s] of [[0, 4.75, 1.3], [-2.2, 4.4, 1.0], [2.2, 4.4, 1.0]]) {
    k.lamp(0xffdf9d, x, y, -0.3, 0.06, 0.07, 0.06);
    k.bloom(x, y, -0.2, s);
  }
  p.fascia(paintedSign('Wild Stem Flowers', { back: '#2b2c24', ink: '#f0e4c6', depth: 2, face: 'Caveat Brush', size: 104, spacing: 3, ends: 'sprig' }), 4.6);
  // Waxed canvas, straight hem, bound in leather.
  const canvas = paint(1024, 256, (c, w, h) => {
    c.fillStyle = '#a99a6b';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = i % 2 ? '#0000000e' : '#ffffff12';
      c.fillRect((i * 97.3) % w, (i * 41.7) % h, i % 3 ? 26 : 1.5, i % 3 ? 1.2 : 22);
    }
    c.fillStyle = '#4b452f59';
    for (let i = 1; i < 6; i++) c.fillRect((i * w) / 6, 0, 3, h);
    c.fillStyle = '#6b4327';
    c.fillRect(0, h * 0.95, w, h * 0.05);
    c.fillRect(0, h * 0.75, w, h * 0.018);
  });
  p.awning(canvas, -0.72, 4.5, { flap: 0.15 });
  p.bulbs(-2.9, 1.45, 2.38, 1.06, 22, 0.05);
  k.bloom(-2, 2.36, 1.1, 1.1);
  k.bloom(0.3, 2.36, 1.1, 1.1);
  p.coachLamp(1.62, 2.62);
  // A cut-iron leaf on a chain, turning in the wind.
  k.box(iron, 3.0, 3.0, 0.6, 0.035, 0.035, 0.8);
  r.at(3.0, 2.98, 0.86, half - 0.55, () => {
    const leafSign = r.mover();
    r.into(leafSign, () => {
      for (const s of [-1, 1]) r.rod(iron, [s * 0.16, 0, 0], [s * 0.16, -0.14, 0], 0.007);
      r.turn('cylinder', 0x9c6238, 0, -0.42, -0.02, 0.29, 0.04, wood, half);
      r.add('ring', iron, 0, -0.42, 0.0, 0.29, 0.29, 0.14, metal);
      r.rod(0xf0e4c6, [0, -0.62, 0.03], [0, -0.26, 0.03], 0.011);
      for (let i = 0; i < 3; i++) {
        for (const s of [-1, 1]) r.ball(0xf0e4c6, s * 0.075, -0.53 + i * 0.09, 0.03, 0.062 - i * 0.008, 0.024, 0.008, plain);
      }
    });
    r.actions.push((time) => {
      leafSign.rotation.z = 0.05 * Math.sin(time * 1.7) + 0.025 * Math.sin(time * 2.9);
      leafSign.rotation.y = 0.3 * Math.sin(time * 0.6) + 0.12 * Math.sin(time * 1.35);
    });
  });
  const blooms = [0xc9642f, 0xe3a63f, 0xefe2c0];
  climbing(r, [[1.62, 0.45], [1.66, 0.85], [1.6, 1.25], [1.65, 1.65], [1.6, 2.05], [1.63, 2.42], [1.8, 2.72], [2.15, 2.88], [2.5, 2.86], [2.82, 2.94]], blooms, 0x3f5f38);
  climbing(r, [[-3.05, 0.5, 0.24], [-3.08, 0.95, 0.24], [-3.02, 1.4, 0.24], [-3.1, 1.85, 0.24], [-3.04, 2.3, 0.24], [-3.0, 2.75, 0.26], [-2.85, 3.15, 0.3], [-2.55, 3.55], [-2.2, 3.78], [-1.8, 4.0]], blooms, 0x3f5f38);
  // Tiered flower cart.
  r.at(-1.5, ground, 0.86, 0, () => {
    for (const [y, z] of [[0.2, 0.18], [0.5, -0.14]]) {
      r.box(0xb98558, 0, y, z, 1.9, 0.04, 0.34, wood);
      for (const s of [-1, 1]) r.box(0x8a5c3a, s * 0.86, y / 2, z, 0.05, y, 0.28, wood);
    }
    const mix = [
      { colors: [0x8e2f3c, 0xb5483f], h: 0.2, spreadBy: 0.14, count: 10, size: 0.062 },
      { type: 'lily', colors: [0xf6cd5e, 0xf2b43c], h: 0.22, spreadBy: 0.13, count: 8, size: 0.066 },
      { type: 'hydrangea', colors: [0x6f86b8], h: 0.15, spreadBy: 0.11, count: 5, size: 0.07 },
      { colors: [0xd9702f, 0xe89a45], h: 0.2, spreadBy: 0.14, count: 10, size: 0.06 },
      { type: 'spray', colors: [0xfff4da], h: 0.2, spreadBy: 0.13, count: 12, size: 0.045 },
    ];
    for (let i = 0; i < 5; i++) {
      bucketOf(r, -0.74 + i * 0.37, 0.22, 0.18, mix[i], { radius: 0.095, h: 0.17, color: i % 2 ? 0x8d7a5c : 0x8f9893 });
      bucketOf(r, -0.74 + i * 0.37, 0.52, -0.14, mix[(i + 2) % 5], { radius: 0.095, h: 0.17, color: i % 2 ? 0x8f9893 : 0x5e6b4c });
    }
  });
  bucketOf(r, 0.35, ground, 0.62, { type: 'lily', colors: [0xf2865c, 0xf5a981], h: 0.38, spreadBy: 0.2, count: 12, size: 0.075 }, { radius: 0.13, h: 0.3 });
  bucketOf(r, 0.8, ground, 0.8, { colors: [0x8e2f3c, 0xc05a3a], h: 0.27, spreadBy: 0.19, count: 14, size: 0.07 }, { radius: 0.13, h: 0.24, color: 0xc98f74 });
  const bunches = menuBoard({
    title: 'Fresh today',
    head: 'Caveat Brush',
    body: 'Caveat Brush',
    style: 'slate',
    size: 68,
    small: 42,
    lines: [['Peonies', '9'], ['Garden roses', '12'], ['Wild bunch', '15'], ['Hydrangea', '8']],
    note: 'we deliver locally',
  });
  easel(r, bunches, 2.84, 1.1, 0.52, 0.66, -0.15, 0xc49a6c);
  r.porch(-1.2, 2.35, 1.1, 0.95);
}

function ramen(k, r) {
  k.box(timber, 0, 3.07, 0.94, 2.36, 0.72, 0.14);
  k.panel(new THREE.MeshBasicMaterial({ map: japaneseSign('夜ラーメン', 'YORU RAMEN', { face: 'Potta One', back: ['#a92a20', '#8c1f18'], ink: '#fff0d0', size: 100, small: 40, frame: false }) }), 0, 3.07, 1.016, 2.24, 0.62);
  // Tall cloth banner that stirs in the breeze.
  const map = banner('ラーメン');
  r.at(-2.86, 0, 1.14, 0.1, () => {
    r.turn('cylinder', 0x4b4f56, 0, ground, 0, 0.18, 0.09, plaster);
    r.rod(0xe5dfd0, [0, ground, 0], [0, 2.56, 0], 0.016, metal);
    r.rod(0xe5dfd0, [0, 2.5, 0], [0.5, 2.5, 0], 0.012, metal);
    const cloth = r.plate(map, 0.25, 1.62, 0, 0.44, 1.76);
    cloth.material.side = THREE.DoubleSide;
    const rest = cloth.matrix.clone();
    const move = new THREE.Matrix4();
    const swing = new THREE.Matrix4();
    r.actions.push((time) => {
      // Swing around the pole, not the middle of the cloth.
      swing.makeRotationY(0.16 * Math.sin(time * 1.3) + 0.07 * Math.sin(time * 2.9));
      move.makeTranslation(-0.22, 0, 0).multiply(swing).multiply(new THREE.Matrix4().makeTranslation(0.22, 0, 0));
      cloth.matrix.copy(rest).multiply(move);
      cloth.matrixWorldNeedsUpdate = true;
    });
  });
  r.at(0, ground - 0.23, 0, 0, () => {
    for (const x of [-2.0, -1.05, -0.1]) roundStool(r, x, 0.92, 0.66);
  });
  k.vendingMachine(2.79, 1.02);
  // Drinks crates by the counter.
  for (const [x, y, color] of [[1.16, 0, 0xd9a02f], [1.16, 0.29, 0xb23a2b]]) {
    r.box(color, x, ground + y + 0.13, 0.52, 0.46, 0.26, 0.34, enamel);
    for (let i = 0; i < 6; i++) r.turn('bottle', i % 2 ? 0x4b2c1b : 0x35573f, x - 0.15 + (i % 3) * 0.15, ground + y + 0.12, 0.45 + Math.floor(i / 3) * 0.14, 0.05, 0.27, { gloss: 0.9 });
  }
  r.porch(-2, 2.2, 1.1, 0.6);
}

function espresso(k, r) {
  const p = parts(k);
  p.fascia(paintedSign('PORT ESPRESSO', { back: '#5a1824', ink: '#f6d48e', depth: 3, face: 'Limelight', size: 84, spacing: 12, ends: 'deco', rule: true }), 4.4);
  const badge = roundSign('#7d2430', '#fbe8c0', (c, w) => {
    c.lineWidth = 11;
    c.beginPath();
    c.arc(w / 2 - 10, 190, 62, 0, PI);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(w / 2 + 58, 208, 22, -1.2, 1.5);
    c.stroke();
    c.fillRect(w / 2 - 88, 266, 156, 9);
    for (const x of [-42, -10, 22]) {
      c.beginPath();
      c.moveTo(w / 2 + x, 166);
      c.bezierCurveTo(w / 2 + x + 20, 140, w / 2 + x - 20, 126, w / 2 + x, 98);
      c.stroke();
    }
    c.font = type(44, 'Limelight');
    c.fillText('CAFFÈ', w / 2, 324);
  });
  const roundel = new THREE.MeshBasicMaterial({ map: badge, alphaTest: 0.5, color: 0xf3e4cc });
  k.panel(roundel, 0, 5.74, 0.16, 1.0, 1.0);
  k.bloom(0, 5.74, 0.35, 1.5);
  p.chase(r, -3.1, 3.1, 3.43, 0.44, 27);
  k.bloom(-1.8, 3.42, 0.5, 1.2);
  k.bloom(1.8, 3.42, 0.5, 1.2);
  const cloth = paint(1024, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h * 0.76);
    g.addColorStop(0, '#6f1f2b');
    g.addColorStop(1, '#98303c');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#7d2532';
    c.fillRect(0, h * 0.76, w, h * 0.24);
    c.fillStyle = '#f7e2b8';
    c.fillRect(0, h * 0.965, w, 8);
    c.font = type(56, 'Playball');
    c.textAlign = 'center';
    if ('letterSpacing' in c) c.letterSpacing = '5px';
    c.fillText('caffè   ·   panini   ·   gelato', w / 2, h * 0.905);
  });
  p.awning(cloth, -0.78, 4.35, { flap: 0.22 });
  for (const s of [-1, 1]) {
    p.globeLamp(s * 3.13, 2.55, 0.32);
  }
  // Terrace.
  r.at(0, ground - 0.23, 0, 0, () => {
    table(r, -1.45, 0.98, { radius: 0.3, color: 0xe9dcc4 });
    bentwoodChair(r, -1.95, 0.95, half - 0.2, 0x2d4a3a);
    bentwoodChair(r, -0.95, 0.95, -half + 0.2, 0x2d4a3a);
    vaseOf(r, -1.5, 0.955, 0.95, { colors: [0xe0533d], h: 0.13, spreadBy: 0.06, count: 4, size: 0.04 }, { radius: 0.035, h: 0.11 });
    r.turn('cup', 0xf6ead4, -1.32, 0.96, 1.07, 0.045, 0.06, china);
  });
  const menu = menuBoard({
    title: 'Menu',
    head: 'Limelight',
    body: 'Federo',
    lines: [['Espresso', '2.40'], ['Cortado', '2.90'], ['Cappuccino', '3.40'], ['Cannoli', '3.20'], ['Affogato', '4.80']],
    note: 'buongiorno!',
  });
  sandwichBoard(r, menu, 0.62, 1.32, 0.52, 0.74, 0x7a4a2c, -0.08);
  cypress(r, -2.8, 0.58, 0.95, 0xb5623f);
  cypress(r, 2.86, 0.52, 0.95, 0xb5623f);
  r.porch(-1.2, 2.35, 1.2, 0.8);
}

function bicycleSpot(k) {
  k.bicycle(0.55, 1.12);
}

function bookshop(k, r) {
  const p = parts(k);
  p.fascia(paintedSign('Corner Page Books', { back: '#1f4236', ink: '#e9c983', depth: 3, face: 'Pirata One', size: 98, spacing: 5, ends: 'lozenge', rule: 'double' }), 4.5, 3.13, 0.34);
  // Book sign on an iron bracket, seen from along the street.
  k.box(ink, 3.0, 3.02, 0.66, 0.035, 0.035, 0.85);
  r.at(3.0, 2.68, 0.76, half - 0.5, () => {
    // The two halves of the cover open and close, like a slow page turn.
    for (const s of [-1, 1]) {
      const cover = r.mover();
      r.into(cover, () => {
        r.box(0x8e3a2c, s * 0.17, 0, 0, 0.34, 0.44, 0.05, enamel);
        for (const z of [-0.03, 0.03]) r.box(0xf5e8cb, s * 0.165, 0.01, z, 0.3, 0.39, 0.035, plain);
        for (let i = 0; i < 5; i++) r.box(0x6f5a48, s * 0.17, 0.12 - i * 0.06, 0.05, 0.2, 0.012, 0.012, plain);
        r.rod(ink, [s * 0.12, 0.2, 0], [s * 0.05, 0.34, 0], 0.008);
      });
      r.actions.push((time) => (cover.rotation.y = s * (0.3 + 0.2 * Math.sin(time * 0.8))));
    }
  });
  p.coachLamp(-3.12, 2.5);
  p.coachLamp(1.2, 2.5);
  // The half-glazed door closes on its right hinge as the rain sets in.
  const painted = 0x2b5143;
  const x0 = k.acrossFront(634);
  const x1 = k.acrossFront(852);
  const y0 = k.upFront(434);
  const y1 = k.upFront(68);
  const mid = (y0 + y1) / 2;
  const post = x0 + 0.48;
  r.box(painted, post, mid, -0.02, 0.09, y1 - y0, 0.1, wood);
  r.box(painted, (x0 + post) / 2, y0 + 0.42, -0.03, post - x0, 0.84, 0.05, planks);
  r.box(painted, (x0 + post) / 2, y0 + 1.45, -0.02, post - x0, 0.05, 0.05, wood);
  r.box(painted, (x0 + post) / 2, y0 + 0.86, -0.01, post - x0, 0.06, 0.08, wood);
  const door = r.mover();
  door.position.set(x1 - 0.02, 0, -0.06);
  r.into(door, () => {
    const w = x1 - post - 0.08;
    r.box(painted, -w / 2, y0 + 0.45, 0, w, 0.9, 0.055, planks);
    r.box(0x6b8984, -w / 2, y0 + 1.56, 0, w - 0.09, 1.28, 0.008, glass);
    for (const x of [-0.045, -w + 0.045]) r.box(painted, x, mid, 0, 0.09, y1 - y0 - 0.04, 0.06, wood);
    for (const y of [y0 + 0.92, y0 + 1.6, y1 - 0.08]) r.box(painted, -w / 2, y, 0, w, 0.08, 0.06, wood);
    r.ball(0xd99a3c, -w + 0.05, y0 + 1.02, 0.06, 0.035, 0.035, 0.035, metal);
  });
  r.actions.push(() => {
    door.rotation.y = -1.28 * (1 - THREE.MathUtils.smoothstep(k.climate.falling.value, 0, 0.72));
  });
  // Second-hand trolley.
  r.at(-1.75, ground, 0.86, 0.06, () => {
    for (const y of [0.3, 0.68]) {
      r.box(0x7c4a2c, 0, y, 0, 1.5, 0.035, 0.36, wood);
      r.box(0x7c4a2c, 0, y + 0.06, 0.18, 1.5, 0.09, 0.025, wood);
      books(r, -0.71, 0.71, y + 0.02, 0, { h: 0.27, d: 0.2 });
    }
    for (const s of [-1, 1]) {
      r.box(0x7c4a2c, s * 0.75, 0.56, 0, 0.04, 0.8, 0.38, wood);
      r.add('cylinder', ink, s * 0.62, 0.09, 0.15, 0.085, 0.04, 0.085, enamel, half);
      r.add('ring', 0xb98a3d, s * 0.62, 0.09, 0.19, 0.055, 0.055, 0.1, metal);
    }
    const label = paintedSign('All books £2', { back: '#f3e3bf', ink: '#8e3a2c', depth: 0, face: 'IM Fell English', size: 104, width: 640 });
    r.box(0x7c4a2c, 0, 0.72, 0.2, 0.92, 0.2, 0.025, wood);
    r.plate(label, 0, 0.72, 0.214, 0.86, 0.15);
  });
  bicycleSpot(k);
  r.porch(-1.6, 2.5, 1.2, 0.85);
}

// The bakers are already preparing tomorrow's bread after closing time.
function bakeryHours(r) {
  const x = 0.78, y = 2.2, z = -0.24;
  for (const side of [-1, 1]) {
    const end = x + side * 0.416;
    r.rod(0xb59058, [end, 2.75, z], [end, y, z], 0.008, metal);
    r.ball(0xd9ae61, end, y, z, 0.024);
  }
  r.rod(0x976534, [x - 0.42, y, z], [x + 0.42, y, z], 0.009, metal);
  const pivot = r.mover();
  pivot.position.set(x, y, z);
  r.into(pivot, () => r.box(0x8b542c, 0, 0, 0, 0.8, 0.32, 0.034, wood));
  const faces = ['Open', 'Closed'].map((text, side) => {
    const map = paintedSign(text, {
      face: 'Shrikhand', size: 84, width: 350, height: 132, depth: 1,
      back: side ? '#293a4d' : '#f7e4b5', ink: side ? '#ffdf9e' : '#813c27',
    });
    const plate = r.plate(map, 0, 0, 0, 0.77, 0.29);
    const mount = new THREE.Matrix4().makeRotationX(side * PI).setPosition(0, 0, side ? -0.018 : 0.018);
    return { plate, mount };
  });
  r.actions.push(() => {
    pivot.rotation.x = PI * THREE.MathUtils.smoothstep(r.uniforms.dark.value, 0.67, 0.94);
    pivot.updateMatrix();
    for (const { plate, mount } of faces) {
      plate.matrix.multiplyMatrices(pivot.matrix, mount);
      plate.matrixWorldNeedsUpdate = true;
    }
  });
}

function bakery(k, r) {
  bakeryHours(r);
  const p = parts(k);
  p.fascia(paintedSign('Golden Crust Bakery', { back: '#20365a', ink: '#f9d587', shade: '#a3482a', depth: 5, face: 'Shrikhand', size: 82, spacing: 2, ends: 'wheat' }), 4.7);
  // Three domed awnings instead of one long blind.
  const candy = paint(512, 128, (c, w, h) => {
    for (let i = 0; i < 22; i++) {
      c.fillStyle = i % 2 ? '#fff3d8' : '#d98a3a';
      c.fillRect((i * w) / 22, 0, w / 22 + 1, h);
    }
  });
  const dome = new THREE.SphereGeometry(1, 30, 10, 0, PI, 0, half);
  const skirt = new THREE.CylinderGeometry(1, 1, 1, 30, 1, true, -half, PI);
  const canvas = new THREE.MeshLambertMaterial({ map: candy, side: THREE.DoubleSide, emissive: 0x3a2412 });
  for (const [x, w] of [[-2.2, 0.68], [-0.8, 0.68], [0.6, 0.68], [2.26, 0.8]]) {
    k.add(dome, 0xffffff, x, 2.6, 0.12, w, 0.4, 0.74, 0, 0, 0, canvas);
    k.add(skirt, 0xffffff, x, 2.55, 0.12, w, 0.1, 0.74, 0, 0, 0, canvas);
  }
  p.globeLamp(3.13, 2.62, 0.3, 0xcaa257);
  // Pretzel sign.
  k.box(ink, -3.0, 3.03, 0.82, 0.03, 0.03, 0.75);
  r.at(-3.0, 3.02, 1.0, 0.35, () => {
    const crust = 0xb9702c;
    const pretzel = r.mover();
    r.into(pretzel, () => {
      for (const s of [-1, 1]) {
        r.add('ring', crust, s * 0.085, -0.27, 0, 0.1, 0.12, 0.42, bread);
        r.rod(crust, [s * 0.12, -0.43, 0.02], [-s * 0.05, -0.27, 0.03], 0.026, bread);
        r.rod(ink, [s * 0.08, -0.15, 0], [s * 0.08, 0, 0], 0.007);
      }
      r.add('arch', crust, 0, -0.33, 0, 0.17, -0.15, 0.36, bread);
    });
    // Swings, slows down, then catches the next gust.
    r.actions.push((time) => {
      const t = time % 7;
      pretzel.rotation.z = 0.34 * Math.exp(-t * 0.5) * Math.sin(t * 4.6) * Math.min(1, t * 2);
    });
  });
  // Bread table with labelled baskets.
  r.at(-0.95, ground, 0.92, 0, () => {
    r.box(0xb07a48, 0, 0.6, 0, 2.05, 0.045, 0.52, wood);
    for (const x of [-0.92, 0.92]) for (const dz of [-0.2, 0.2]) r.box(0x8a5a34, x, 0.3, dz, 0.055, 0.6, 0.055, wood);
    r.box(0x8a5a34, 0, 0.16, 0, 1.9, 0.03, 0.42, wood);
    r.turn('bucket', 0xa86a35, -0.76, 0.18, 0, 0.17, 0.2, woven);
    r.turn('bucket', 0xa86a35, 0.76, 0.18, 0, 0.17, 0.2, woven);
    for (let i = 0; i < 6; i++) r.ball(0xcf8a42, (i < 3 ? -0.76 : 0.76) + 0.07 * Math.cos(i * 2.1), 0.39, 0.07 * Math.sin(i * 2.1), 0.085, 0.055, 0.08, bread);
    for (const x of [-0.72, -0.24]) buns(r, x, 0.623, 0, { w: 0.38, d: 0.3, count: 9, color: x < -0.5 ? 0xdb923f : 0xc87a30 });
    for (let i = 0; i < 4; i++) r.add('loaf', 0xd38b40, 0.2 + i * 0.1, 0.67, 0, 0.085, 0.23, 0.085, bread, half);
    r.ball(0xc98343, 0.78, 0.69, 0, 0.16, 0.09, 0.15, bread);
  });
  const today = menuBoard({
    title: 'Baked today',
    head: 'Shrikhand',
    body: 'Kalam',
    size: 52,
    lines: [['Sourdough', '4.20'], ['Croissant', '2.40'], ['Baguette', '2.10'], ['Lemon tart', '3.60']],
    note: 'from 7am',
    style: 'enamel',
  });
  sandwichBoard(r, today, 1.02, 1.28, 0.54, 0.74, 0x22395c, -0.1);
  lavender(r, -2.72, 0.6, 0xe9dfca);
  lavender(r, 2.9, 0.5, 0xe9dfca);
  r.porch(-0.9, 2.3, 1.2, 0.95);
}

function recordShop(k, r) {
  const p = parts(k);
  p.sign(letterboard(['NOW SPINNING  SOUL · FUNK · JAZZ', 'USED VINYL BOUGHT AND SOLD']), 0, 3.17, 0.462, 5.9, 0.54, 0xf6e6c8);
  for (const y of [3.5, 2.84]) p.bulbs(-3.1, 3.1, y, 0.53, 30);
  k.bloom(-1.6, 3.18, 0.6, 2.2);
  k.bloom(1.6, 3.18, 0.6, 2.2);
  // Neon name on the tower, under a record that turns.
  const name = p.glowSign(neon('B-SIDE', '#ff4f8b', { face: 'Monoton', size: 215 }), 0, 4.22, 0.375, 2.5, 0.73);
  p.glowSign(neon('RECORDS', '#4fd8ff', { size: 200, height: 260 }), 0, 3.79, 0.375, 1.7, 0.43);
  k.bloom(0, 4.2, 0.6, 2.4);
  r.at(0, 5.22, 0.34, 0, () => {
    const vinyl = r.mover();
    r.into(vinyl, () => {
      r.add('cylinder', 0x17161d, 0, 0, 0, 0.60, 0.035, 0.60, { gloss: 0.6 }, half);
      for (const s of [0.27, 0.34, 0.41, 0.48, 0.55]) r.add('ring', 0x34323f, 0, 0, 0.032, s, s, 0.06, enamel);
      r.add('cylinder', 0xe2574a, 0, 0, 0.012, 0.21, 0.035, 0.21, enamel, half);
      r.add('cylinder', 0xf6e3bd, 0, 0.10, 0.02, 0.045, 0.035, 0.045, enamel, half);
      r.add('cylinder', 0xf6e3bd, 0, 0, 0.022, 0.03, 0.035, 0.03, metal, half);
    });
    r.actions.push((time) => (vinyl.rotation.z = -time * 0.9));
  });
  k.add(new THREE.TorusGeometry(0.64, 0.018, 6, 56), 0xff6fa0, 0, 5.22, 0.37, 1, 1, 1, 0, 0, 0, k.lightMaterial);
  const open = p.glowSign(neon('OPEN', '#ff8a3c', { size: 170, height: 280, width: 640, outline: true }), k.acrossFront(636), 2.22, 0.02, 0.62, 0.28);
  // The sign hums and dips now and then.
  r.actions.push((time) => {
    // The name breathes on the beat, and strikes up again now and then.
    const s = time % 13;
    const strike = s < 1.1 ? (Math.sin(s * 43) * Math.sin(s * 17) > 0.1 - s * 0.6 ? 1 : 0.12) : 1;
    name.material.color.setScalar(strike * (0.86 + 0.14 * Math.max(0, Math.sin(time * 5.6)) ** 2));
    const t = time % 9;
    open.material.color.setScalar(t > 8.2 && Math.sin(time * 38) > 0.3 ? 0.35 : 1);
  });
  const posters = [
    poster('#e8b04a', '#5a2140', 'SOUL', 'FRIDAY LATE', 'rays'),
    poster('#2f6f73', '#f5dcae', 'DUB', 'ALL DAY SUNDAY', 'waves'),
    poster('#d8553f', '#2a1c33', 'JAZZ', 'LIVE UPSTAIRS', 'rings'),
  ];
  // Pasted on the side walls, where the street turns.
  for (const s of [-1, 1]) {
    posters.forEach((map, i) => {
      k.panel(new THREE.MeshBasicMaterial({ map, color: 0xb9b0b5 }), s * 3.215, 0.68 + 0.02 * i, -0.45 - i * 0.5, 0.44, 0.62, 0, s * half);
    });
  }
  // Bargain bins and a speaker on the pavement.
  r.at(-1.75, ground, 0.86, 0, () => {
    r.box(0x3d3a5e, 0, 0.17, 0, 2.0, 0.34, 0.54, planks);
    r.box(0xd8b25e, 0, 0.35, 0, 2.06, 0.035, 0.6, enamel);
    [3, 0, 4].forEach((cover, i) => crate(r, -0.65 + i * 0.65, 0.37, 0, 0.6, art.covers[cover], 11));
    r.plate(paintedSign('BARGAIN BINS £3', { back: '#f2c14e', ink: '#2a1c33', depth: 0, face: 'League Gothic', size: 112, spacing: 8, width: 900 }), 0, 0.17, 0.275, 1.6, 0.21);
  });
  r.at(0.79, ground, 0.52, -0.12, () => {
    r.box(0x2a2733, 0, 0.5, 0, 0.5, 1.0, 0.42, wood);
    r.box(0x17161d, 0, 0.5, 0.215, 0.43, 0.92, 0.012, plaster);
    for (const [y, s] of [[0.32, 0.17], [0.74, 0.1]]) {
      const cone = r.mover();
      cone.position.set(0, y, 0.225);
      r.into(cone, () => {
        r.add('ring', 0xd8b25e, 0, 0, 0, s, s, 0.12, metal);
        r.add('cylinder', 0x4a4356, 0, 0, -0.005, s * 0.95, 0.014, s * 0.95, enamel, half);
        r.ball(0x1b1922, 0, 0, 0.012, s * 0.36, s * 0.36, 0.03, enamel);
      });
      // The cone kicks with the beat inside.
      r.actions.push((time) => (cone.position.z = 0.225 + 0.012 * Math.max(0, Math.sin(time * 5.6)) ** 6));
    }
  });
  // Snake plants in painted drums.
  for (const [x, z, color] of [[-2.94, 0.62, 0xe2574a], [2.9, 0.5, 0x3fa7b0]]) {
    r.turn('cylinder', color, x, ground, z, 0.19, 0.36, enamel);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      r.add('leaf', i % 2 ? 0x4c7f58 : 0x7da866, x + Math.cos(a) * 0.08, ground + 0.34, z + Math.sin(a) * 0.08, 0.13, 0.25 + (i % 4) * 0.045, 0.1, { gloss: 0.2 }, 0.16, half - a);
    }
  }
  r.porch(-1.4, 2.7, 1.25, 0.85);
}

export const fronts = [mori, barber, florist, ramen, espresso, bookshop, bakery, recordShop];

/* What stands on each street corner, to the right of the shop. */
export function corner(k, r, index) {
  const red = 0xc0332b;
  if (index === 0 || index === 3) {
    k.plant(2, 3.57, 0.2, 0.24, 1.23, 1.22);
    k.plant(3, 3.55, 0.2, 0.72, 0.94, 0.75);
  } else if (index === 1) {
    // Pillar box.
    k.shade(3.62, 0.5, 0.95, 0.8);
    r.turn('cylinder', 0x1b1a20, 3.62, ground, 0.5, 0.215, 0.13, enamel);
    r.turn('cylinder', red, 3.62, ground + 0.13, 0.5, 0.2, 1.08, enamel);
    r.turn('cylinder', red, 3.62, ground + 1.2, 0.5, 0.235, 0.07, enamel);
    r.turn('cap', red, 3.62, ground + 1.26, 0.5, 0.215, 0.1, enamel);
    r.box(0x14131a, 3.62, ground + 1.05, 0.69, 0.2, 0.032, 0.03);
    r.box(cream2, 3.62, ground + 0.8, 0.7, 0.13, 0.17, 0.008);
    r.box(0xa42a24, 3.62, ground + 0.5, 0.695, 0.24, 0.36, 0.012, enamel);
    k.plant(2, 3.5, 0.2, 0.1, 0.95, 0.85);
  } else if (index === 5) {
    // Phone box between the bookshop and the bakery.
    k.shade(3.66, 0.35, 1.5, 1.2);
    r.at(3.66, ground, 0.35, 0.39, () => {
      const w = 0.66;
      r.box(0x4b4b50, 0, 0.04, 0, w + 0.08, 0.08, w + 0.08, plaster);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) r.box(red, (sx * (w - 0.07)) / 2, 1.0, (sz * (w - 0.07)) / 2, 0.08, 1.9, 0.08, enamel);
      for (const [ry] of [[0], [half], [-half], [PI]]) {
        r.at(0, 0, 0, ry, () => {
          r.box(red, 0, 0.27, w / 2 - 0.03, w - 0.1, 0.4, 0.04, enamel);
          for (let i = 0; i < 7; i++) r.box(red, 0, 0.5 + i * 0.2, w / 2 - 0.03, w - 0.1, 0.026, 0.03, enamel);
          for (const x of [-0.17, 0.17]) r.box(red, x, 1.12, w / 2 - 0.03, 0.024, 1.3, 0.03, enamel);
          r.box(red, 0, 1.95, w / 2 - 0.05, w, 0.24, 0.1, enamel);
          r.box(0xfff0cf, 0, 1.96, w / 2 + 0.003, 0.5, 0.11, 0.012, glow);
        });
      }
      r.box(0xf6cf8d, 0, 1.78, 0, 0.4, 0.03, 0.4, glow);
      r.box(0x20232a, 0, 1.05, -0.2, 0.26, 0.42, 0.12, enamel);
      r.box(red, 0, 2.1, 0, w + 0.06, 0.07, w + 0.06, enamel);
      r.add('cap', red, 0, 2.12, 0, w * 0.52, 0.16, w * 0.52, enamel);
    });
    k.bloom(3.66, 1.95, 0.75, 1);
  } else if (index === 4) {
    r.at(0, 0, 0, 0, () => {
      const y = planter(r, 3.6, 0.5, 0.28, 0xb5623f, 0.42);
      foliageBall(r, 3.6, y + 0.33, 0.5, 0.36, 420, [0x7d9470, 0x5f7f5a, 0x93a884], 0.95);
    });
  } else if (index === 6) {
    lavender(r, 3.5, 0.62, 0xb5623f);
    k.plant(2, 3.62, 0.2, 0.18, 1.05, 0.95);
  } else {
    k.plant(2, 3.6, 0.2, 0.24, index === 2 ? 1.23 : 0.9, index === 2 ? 1.22 : 0.8);
    leaves(r, 3.5, ground, 0.6, 26, 0.17, 0.35);
  }
}
const cream2 = 0xf3e6cb;
