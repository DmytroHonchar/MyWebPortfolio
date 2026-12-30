import { asset, yieldPage } from './assets.js';
import * as THREE from 'three';
import { corner, fronts } from './fronts.js';
import { buildHouses, loadHouses } from './houses.js';
import { furnish } from './interiors.js';
import { finishSigns, loadFaces, paint, recolours, repaint } from './paint.js';
import { wildlife } from './wildlife.js';
import { passersBy } from './passers.js';
import { loadPeople } from './people.js';
import { hangInWind, rustle } from './wind.js';
import { planks, Room, roomLights, wood } from './rooms.js';

export const shops = [
  { name: 'Mori Coffee', paint: 0x543e39, japanese: true },
  { name: 'Dockside Barbers', paint: 0x466e73 },
  { name: 'Wild Stem Flowers', paint: 0x8a8a56 },
  { name: 'Yoru Ramen', paint: 0x4a2a27, japanese: true },
  { name: 'Port Espresso', paint: 0x722f32 },
  { name: 'Corner Page', paint: 0x2b5143 },
  { name: 'Golden Crust', paint: 0xd0a347 },
  { name: 'B-Side Records', paint: 0x383a6b },
];

// Openings in the painted shopfronts, as [left, top, right, bottom] in texture pixels.
// Doors either slide behind their neighbour or swing in from the right.
const tileWidth = 887;
const tileHeight = 443.5;
const frontWidth = 6.38;
const frontHeight = 2.8;
const grid = (columns, rows) => rows.flatMap(([t, b]) => columns.map(([l, r]) => [l, t, r, b]));
const openings = [
  {
    reveal: 0x4a2f22,
    panes: [[74, 71, 601, 279]],
    door: { hole: [634, 78, 742, 437], slide: 108 },
  },
  {
    reveal: 0x4f7f72,
    glazed: true,
    panes: [
      [123, 86, 191, 126],
      [203, 86, 289, 126],
      [297, 86, 325, 126],
      [334, 86, 440, 126],
      [123, 136, 191, 313],
      [203, 136, 440, 313],
      [459, 84, 642, 314],
    ],
    door: { hole: [668, 80, 860, 440], swing: 1.3 },
  },
  {
    reveal: 0x55583a,
    glazed: true,
    panes: [
      ...grid(
        [
          [45, 166],
          [173, 286],
          [293, 364],
        ],
        [
          [44, 149],
          [158, 313],
        ],
      ),
      [376, 42, 634, 149],
      [376, 158, 512, 313],
      [520, 148, 634, 313],
    ],
    // The last column has a tall pane beside a divided one.
    joined: [
      [376, 42],
      [634, 42],
      [634, 313],
      [520, 313],
      [520, 149],
      [376, 149],
    ],
    door: { hole: [662, 45, 848, 440], swing: 1.3 },
  },
  {
    reveal: 0x33262a,
    panes: [
      [42, 121, 82, 151],
      [42, 156, 82, 208],
      [42, 213, 82, 267],
      [42, 271, 82, 305],
      [95, 118, 555, 311],
    ],
    door: { hole: [593, 58, 711, 440] },
  },
  {
    reveal: 0x651c28,
    glazed: true,
    panes: [
      [54, 59, 603, 303],
      [662, 120, 747, 309],
      [763, 120, 843, 309],
    ],
  },
  {
    reveal: 0x264a3d,
    glazed: true,
    panes: grid(
      [
        [40, 99],
        [116, 359],
        [379, 528],
        [543, 596],
      ],
      [
        [67, 139],
        [147, 317],
      ],
    ),
    door: { hole: [634, 68, 852, 434] },
  },
  {
    reveal: 0xb98a33,
    glazed: true,
    panes: [[40, 49, 625, 327]],
    door: { hole: [655, 50, 751, 436] },
  },
  {
    reveal: 0x35376a,
    glazed: true,
    panes: [
      [43, 49, 532, 328],
      ...grid(
        [
          [571, 701],
          [720, 845],
        ],
        [
          [66, 256],
          [265, 404],
        ],
      ),
    ],
  },
];
const acrossFront = (px) => (px / tileWidth - 0.5) * frontWidth;
const upFront = (py) => 3.02 - (py / tileHeight) * frontHeight;

// The display window beside each door: centre and width, in shop coordinates.
export const windows = openings.map(({ panes }) => {
  const display = panes.filter(([left]) => left < 630);
  const left = acrossFront(Math.min(...display.map((pane) => pane[0])));
  const right = acrossFront(Math.max(...display.map((pane) => pane[2])));
  return { x: (left + right) / 2, width: right - left };
});

export const step = (2 * Math.PI) / shops.length;
export const radius = 9.8;
const halfWidth = radius * Math.tan(step / 2);
const halfPi = Math.PI / 2;
const gold = 0xd69634;
const timber = 0x3a3033;
const ink = 0x17212d;

function paving(random) {
  return paint(1024, 256, (c, w, h) => {
    c.fillStyle = '#1e2e38';
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j++) {
      for (let i = -1; i < 12; i++) {
        const x = ((i + (j % 2) * 0.5) * w) / 12;
        c.fillStyle = 'hsl(192 13% ' + (30 + random() * 10) + '%)';
        c.beginPath();
        c.roundRect(x, 64 * j, w / 12 - 1.5, 62, 3 + random() * 4);
        c.fill();
        c.fillStyle = '#e1efff36';
        c.fillRect(x + 5, 64 * j + 59, w / 12 - 10, 2);
      }
    }
    for (let i = 0; i < 10000; i++) {
      c.fillStyle = random() > 0.5 ? '#1b203227' : '#94aca231';
      c.fillRect(random() * w, random() * h, random() * 5, random() * 3);
    }
    const wash = c.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, '#10121be6');
    wash.addColorStop(0.7, '#14182930');
    wash.addColorStop(1, '#21304400');
    c.fillStyle = wash;
    c.fillRect(0, 0, w, h);
  });
}

function curtain() {
  return paint(768, 160, (c, w, h) => {
    c.fillStyle = '#e6c9a1';
    c.fillRect(0, 0, w, h);
    const color = '#634434';
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(381, 78, 43, 0, Math.PI);
    c.closePath();
    c.moveTo(424, 80);
    c.bezierCurveTo(452, 68, 450, 110, 418, 103);
    c.moveTo(332, 130);
    c.lineTo(432, 130);
    for (const x of [365, 381, 397]) {
      c.moveTo(x, 64);
      c.bezierCurveTo(x + 13, 45, x - 14, 46, x, 31);
    }
    c.stroke();
    for (const x of [75, 692])
      for (let i = 0; i < 5; i++) {
        const angle = (i * 2 * Math.PI) / 5;
        c.beginPath();
        c.ellipse(x + Math.sin(angle) * 22, 80 - Math.cos(angle) * 22, 10, 15, angle, 0, Math.PI * 2);
        c.stroke();
      }
    for (let i = 0; i < 5; i++) {
      const x = (i * w) / 5;
      const g = c.createLinearGradient(x, 0, x + w / 5, 0);
      for (const [pos, alpha] of [
        [0, 0.28],
        [0.25, 0.03],
        [0.62, 0.09],
        [0.7, 0.17],
        [0.92, 0.03],
        [1, 0.31],
      ]) {
        g.addColorStop(pos, 'rgba(21,17,29,' + alpha + ')');
      }
      c.fillStyle = g;
      c.fillRect(x, 0, w / 5, h);
      c.clearRect(x, 0, 5, h);
    }
    const shade = c.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#160f21b0');
    shade.addColorStop(0.4, '#100e1f08');
    shade.addColorStop(1, '#311a0d18');
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  });
}

function gradient() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'white');
    g.addColorStop(0.26, '#ffffff80');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

// Soft diagonal reflections across a window pane.
function sheen() {
  return paint(256, 256, (c, w, h) => {
    c.fillStyle = 'black';
    c.fillRect(0, 0, w, h);
    c.rotate(0.5);
    for (const [x, width, alpha] of [
      [70, 62, 0.36],
      [142, 14, 0.24],
      [232, 34, 0.17],
    ]) {
      const g = c.createLinearGradient(x, 0, x + width, 0);
      g.addColorStop(0, 'rgba(160,205,232,0)');
      g.addColorStop(0.3, 'rgba(160,205,232,' + alpha + ')');
      g.addColorStop(1, 'rgba(160,205,232,0)');
      c.fillStyle = g;
      c.fillRect(x, -200, width, 700);
    }
  });
}

async function texture(name) {
  const map = await new THREE.TextureLoader().loadAsync(asset('/images/street/' + name + '.webp'));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export async function loadStreet(narrow) {
  const lettering = loadFaces(narrow);
  const houses = loadHouses('/cache/models/houses.bin.gz');
  const shopsReady = Promise.all(['shops', 'shops-west'].map(texture));
  const sky = Promise.all(['valley', 'clouds'].map(texture));
  const surfaces = shopsReady.then(async ([east, west]) => {
    const facades = [];
    for (let i = 0; i < shops.length; i++) {
      const map = repaint((i < 4 ? east : west).image, i, recolours[i]);
      facades.push(new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
      await yieldPage();
    }
    return facades;
  });
  const [[, west], [valley, clouds], facades] = await Promise.all([shopsReady, sky, surfaces, houses, lettering]);
  return { west, valley, clouds, facades };
}

export async function buildStreet(scene, { west, facades }, climate) {
  const random = () => THREE.MathUtils.seededRandom();
  THREE.MathUtils.seededRandom(825);
  const boxShape = new THREE.BoxGeometry();
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
  const potShape = new THREE.CylinderGeometry(1, 0.7, 1, 12);
  const globe = new THREE.SphereGeometry(1, 18, 14);
  const beamMaterial = new THREE.MeshLambertMaterial();
  const stones = paving(random);
  const soft = gradient();
  const batches = new Map();
  const trees = [];
  const places = [];
  const wires = [];
  const targets = [];
  const rooms = [];
  const lights = roomLights(west, climate);
  const house = buildHouses(scene, climate);
  const roomHalo = new THREE.SpriteMaterial({
    map: soft,
    color: 0xff9a45,
    blending: THREE.AdditiveBlending,
    opacity: 0.34,
    depthWrite: false,
  });
  const reflections = new THREE.MeshBasicMaterial({
    map: sheen(),
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const wireMaterial = new THREE.MeshBasicMaterial({ color: ink });
  // Every shop switches on its own lamps, their halos and the light they throw on the pavement.
  const circuits = shops.map(() => ({
    power: { value: 1 },
    lamp: new THREE.MeshBasicMaterial(),
    halo: new THREE.SpriteMaterial({
      map: soft,
      color: 0xff842b,
      blending: THREE.AdditiveBlending,
      opacity: 0.56,
      depthWrite: false,
    }),
    pool: new THREE.MeshBasicMaterial({
      map: soft,
      color: 0xff9b41,
      transparent: true,
      blending: THREE.AdditiveBlending,
      opacity: 0.47,
      depthWrite: false,
    }),
  }));
  let circuit = circuits[0];
  const shadow = new THREE.MeshBasicMaterial({
    map: soft,
    color: 0x08101a,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const foliage = new THREE.MeshBasicMaterial({
    map: west,
    visible: false,
    side: THREE.DoubleSide,
    alphaTest: 0.5,
    color: 0x98acbd,
  });
  const leaves = { value: 0 };
  rustle(foliage, leaves);
  const pavement = new THREE.MeshBasicMaterial({ map: stones });
  const local = new THREE.Matrix4();
  const transform = new THREE.Object3D();

  // Each shop has its own local coordinates. +Z points from the window to the street.
  // Bake static parts into instance buffers once, including all the roof ribs and rails.
  function add(shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, material = beamMaterial) {
    transform.position.set(x, y, z);
    transform.rotation.set(rx, ry, rz, 'YXZ');
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    const key = shape.id + '-' + material.id;
    if (!batches.has(key)) batches.set(key, { shape, material, items: [] });
    batches
      .get(key)
      .items.push([new THREE.Matrix4().multiplyMatrices(local, transform.matrix), new THREE.Color(color)]);
  }
  const box = (...args) => add(boxShape, ...args);
  const pole = (color, x, y, z, r, h, rx = 0, rz = 0) => add(cylinder, color, x, y, z, r, h, r, rx, 0, rz);
  const lamp = (color, x, y, z, w, h, d) => add(globe, color, x, y, z, w, h, d, 0, 0, 0, circuit.lamp);

  function panel(material, x, y, z, w, h, rx = 0, ry = 0, rect = [0, 0, 1, 1], across = 1, down = 1) {
    const geometry = new THREE.PlaneGeometry(w, h, across, down);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, rect[0] + rect[2] * uv.getX(i), 1 - rect[1] - rect[3] * (1 - uv.getY(i)));
    }
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x, y, z);
    item.rotation.set(rx, ry, 0, 'YXZ');
    item.applyMatrix4(local);
    scene.add(item);
    return item;
  }

  // The same, but divided finely enough to ripple.
  function drape(material, x, y, z, w, h, rx, ry, rect) {
    const item = panel(material, x, y, z, w, h, rx, ry, rect, 8, 8);
    const { position } = item.geometry.attributes;
    const hang = Float32Array.from({ length: position.count }, (_, i) => 0.5 - position.getY(i) / h);
    item.geometry.setAttribute('hang', new THREE.BufferAttribute(hang, 1));
    return item;
  }

  function quadrant(i, inset = 0.002) {
    return [(i % 2) * 0.5 + inset, (i % 4 > 1 ? 0.5 : 0) + inset, 0.5 - 2 * inset, 0.5 - 2 * inset];
  }
  function plant(tile, x, y, z, w, h) {
    const item = panel(foliage, x, y + h / 2, z, w, h, 0, 0, quadrant(tile));
    trees.push(item);
  }
  // Only the crown shows above the roofs. The room takes up the space below.
  function treetop(tile, x, z, w, h) {
    const base = 3.12;
    const rect = quadrant(tile);
    rect[3] *= 1 - base / h;
    trees.push(panel(foliage, x, (base + h) / 2, z, w, h - base, 0, 0, rect));
  }
  function bloom(x, y, z, size) {
    const sprite = new THREE.Sprite(circuit.halo);
    sprite.position.set(x, y, z).applyMatrix4(local);
    sprite.scale.setScalar(size);
    scene.add(sprite);
  }
  const shade = (x, z, w, d) => panel(shadow, x, 0.213, z, w, d, -halfPi);
  const pool = (x, z, w, d) => panel(circuit.pool, x, 0.212, z, w, d, -halfPi);

  function lantern(x, y, z, red = false) {
    pole(ink, x, y, z, 0.066, 0.83);
    lamp(red ? 0xff5930 : 0xffb047, x, y, z, 0.197, 0.348, 0.197);
    for (let j = -4; j <= 4; j++) {
      const r = 0.199 * Math.sqrt(1 - (j * 0.184) ** 2);
      add(cylinder, red ? 0xc44128 : 0xce7832, x, y + j * 0.064, z, r, 0.008, r, 0, 0, 0, circuit.lamp);
    }
    for (const d of [-1, 1]) pole(ink, x, y + d * 0.34, z, 0.106, 0.068);
    bloom(x, y, z + 0.18, 1.5);
    bloom(x, y, z + 0.19, 0.63);
    pool(x, z + 0.2, 1.9, 1.4);
  }

  function pot(x, z, r, flower = false) {
    shade(x, z, r * 3.8, r * 2.8);
    add(potShape, flower ? 0x446374 : 0x994935, x, 0.21 + r * 0.75, z, r, 1.5 * r, r);
    pole(flower ? 0x7695a1 : 0xac6754, x, 0.21 + r * 1.45, z, r * 1.09, r * 0.28);
    pole(ink, x, 0.21 + r * 1.6, z, r, 0.03);
    plant(flower ? 3 : 2, x, 0.21 + r * 1.33, z, r * 3.6, r * 3.1);
  }

  function stool(x, z) {
    shade(x, z, 0.76, 0.57);
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        box(timber, x + dx * 0.105, 0.51, z + dz * 0.105, 0.041, 0.55, 0.041, -dz * 0.12, 0, dx * 0.12);
      }
    pole(ink, x, 0.78, z, 0.205, 0.07);
    pole(0x996744, x, 0.826, z, 0.21, 0.044);
  }

  // A small ceramic maneki-neko beside the grinder.
  function luckyCat(x, y, z) {
    const porcelain = 0xffe4b7;
    const ball = (color, dx, dy, dz, w, h, d) => add(globe, color, x + dx, y + dy, z + dz, w, h, d);
    ball(porcelain, 0, 0.145, 0, 0.15, 0.165, 0.123);
    ball(0xc73629, 0, 0.255, 0, 0.131, 0.038, 0.129);
    ball(gold, 0, 0.223, 0.128, 0.032, 0.032, 0.023);
    ball(porcelain, 0, 0.355, 0.017, 0.16, 0.133, 0.137);
    for (const side of [-1, 1]) {
      ball(porcelain, 0.073 * side, 0.035, 0.079, 0.066, 0.04, 0.057);
      ball(ink, 0.059 * side, 0.364, 0.144, 0.014, 0.016, 0.012);
      ball(0xe78266, 0.086 * side, 0.334, 0.129, 0.023, 0.013, 0.014);
      add(
        potShape,
        side < 0 ? 0xa45b2c : porcelain,
        x + side * 0.094,
        y + 0.46,
        z,
        0.055,
        0.113,
        0.044,
        Math.PI,
        0,
        side * 0.32,
      );
    }
    ball(0xb55241, 0, 0.336, 0.156, 0.018, 0.011, 0.009);
    ball(porcelain, -0.155, 0.237, 0.052, 0.05, 0.121, 0.053);
    ball(porcelain, -0.154, 0.33, 0.093, 0.054, 0.064, 0.051);
    ball(0xecaa4f, 0.024, 0.121, 0.118, 0.074, 0.095, 0.019);
    ball(porcelain, 0.099, 0.136, 0.119, 0.044, 0.051, 0.046);
  }

  function bicycle(x, z) {
    shade(x, z, 2.12, 0.45);
    const rim = new THREE.TorusGeometry(0.32, 0.024, 6, 32);
    const enamel = 0xca7a42;
    function rod(color, x1, y1, x2, y2, r = 0.019) {
      const length = Math.hypot(x2 - x1, y2 - y1);
      pole(color, x + (x1 + x2) / 2, (y1 + y2) / 2, z + 0.035, r, length, 0, Math.atan2(x1 - x2, y2 - y1));
    }
    for (const axle of [-0.525, 0.525]) {
      add(rim, ink, x + axle, 0.56, z, 1, 1, 1);
      add(rim, 0x9d9f98, x + axle, 0.56, z, 0.91, 0.91, 0.45);
      for (let i = 0; i < 9; i++) {
        const a = (i * Math.PI) / 9;
        const dx = Math.cos(a) * 0.302,
          dy = Math.sin(a) * 0.302;
        rod(0x948582, axle - dx, 0.56 - dy, axle + dx, 0.56 + dy, 0.004);
      }
      add(cylinder, ink, x + axle, 0.56, z, 0.044, 0.14, 0.044, halfPi);
    }
    rod(enamel, -0.525, 0.56, -0.124, 1.03);
    rod(enamel, -0.525, 0.56, 0, 0.51);
    rod(enamel, 0, 0.51, -0.15, 1.17);
    rod(enamel, 0, 0.51, 0.432, 0.935);
    rod(enamel, -0.124, 1.03, 0.436, 0.965);
    rod(enamel, 0.525, 0.56, 0.352, 1.27);
    rod(0xa0aeab, 0.352, 1.25, 0.211, 1.32);
    box(ink, x + 0.2, 1.32, z, 0.063, 0.052, 0.4);
    add(globe, 0x633929, x - 0.154, 1.18, z, 0.156, 0.043, 0.09);
    add(cylinder, ink, x, 0.51, z + 0.062, 0.096, 0.035, 0.096, halfPi);
    box(0x563c30, x + 0.595, 1.093, z, 0.32, 0.244, 0.333);
    for (let j = 0; j < 5; j++) box(0xba8954, x + 0.595, 0.99 + j * 0.047, z, 0.34, 0.029, 0.345);
    plant(3, x + 0.59, 1.17, z, 0.39, 0.32);
  }

  function vendingMachine(x, z) {
    shade(x, z, 1.5, 1.1);
    box(0xa2372e, x, 1.13, z, 1.03, 1.82, 0.65);
    box(ink, x, 0.44, z + 0.336, 0.78, 0.22, 0.02);
    box(0x4f4950, x, 0.44, z + 0.353, 0.706, 0.137, 0.019);
    box(0x80c4ce, x, 1.525, z + 0.34, 0.9, 0.89, 0.028, 0, 0, 0, circuit.lamp);
    for (let row = 0; row < 3; row++) {
      for (let i = -3; i <= 3; i++) {
        const y = 1.243 + row * 0.28;
        const color = [0xff6258, 0x425075, 0x458273, 0xe7ca79, 0xbac4dd][Math.floor(random() * 5)];
        pole(color, x + i * 0.122, y, z + 0.398, 0.045, 0.149);
        pole(0xe1e1d3, x + i * 0.122, y + 0.029, z + 0.398, 0.046, 0.039);
        lamp(0x89f5fd, x + i * 0.122, y - 0.111, z + 0.46, 0.025, 0.009, 0.007);
      }
      box(ink, x, 1.129 + row * 0.28, z + 0.404, 0.92, 0.059, 0.13);
    }
    box(ink, x + 0.23, 0.897, z + 0.34, 0.31, 0.214, 0.079);
    lamp(0x88dadf, x + 0.23, 0.926, z + 0.395, 0.11, 0.019, 0.02);
    bloom(x, 1.54, z + 0.54, 1.08);
  }

  // Part of a painted shopfront, given in its own texture pixels.
  function painted(index, [l, t, r, b], x, z, ry = 0, cloth = null) {
    const width = ((r - l) / tileWidth) * frontWidth;
    const rect = [
      l / tileWidth,
      t / tileHeight,
      (r - l) / tileWidth,
      (b - t) / tileHeight,
    ];
    const height = upFront(t) - upFront(b);
    const make = cloth ? drape : panel;
    return make(cloth ?? facades[index], x, (upFront(t) + upFront(b)) / 2, z, width, height, 0, ry, rect);
  }

  // The painted wall with its windows and doorway cut out.
  function facade(index) {
    const { panes, door, glazed, reveal, joined } = openings[index];
    const holes = door ? [...panes, door.hole] : panes;
    const wall = new THREE.Shape();
    const trace = (path, [l, t, r, b]) => {
      path.moveTo(acrossFront(l), upFront(b));
      path.lineTo(acrossFront(r), upFront(b));
      path.lineTo(acrossFront(r), upFront(t));
      path.lineTo(acrossFront(l), upFront(t));
      path.closePath();
      return path;
    };
    trace(wall, [2, 2, tileWidth - 2, tileHeight - 2]);
    wall.holes = (joined ? [...holes.slice(0, 6), holes[7], door.hole] : holes).map((hole) => trace(new THREE.Path(), hole));
    if (joined) {
      wall.holes.push(new THREE.Path(joined.map(([x, y]) => new THREE.Vector2(acrossFront(x), upFront(y)))));
    }
    const geometry = new THREE.ShapeGeometry(wall);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
      const u = position.getX(i) / frontWidth + 0.5;
      const v = (3.02 - position.getY(i)) / frontHeight;
      uv.setXY(i, u, 1 - v);
    }
    const mesh = new THREE.Mesh(geometry, facades[index]);
    mesh.position.z = 0.012;
    mesh.applyMatrix4(local);
    scene.add(mesh);

    // Give the frames and glazing bars the thickness of a wall.
    for (const hole of holes) {
      const [l, r] = [hole[0], hole[2]].map(acrossFront);
      const [t, b] = [hole[1], hole[3]].map(upFront);
      const deep = hole === door?.hole ? 0.055 : 0.1;
      const lip = 0.014;
      for (const [x, s] of [[l, -1], [r, 1]]) {
        box(reveal, x + s * lip, (t + b) / 2, 0.008 - deep / 2, lip * 2, t - b + lip * 4, deep);
      }
      for (const [y, s] of [[t, 1], [b, -1]]) {
        if (hole !== door?.hole || s > 0) box(reveal, (l + r) / 2, y + s * lip, 0.008 - deep / 2, r - l, lip * 2, deep);
      }
    }
    if (glazed) for (const [l, t, r, b] of panes) {
      const size = [acrossFront(r) - acrossFront(l), upFront(t) - upFront(b)];
      panel(reflections, (acrossFront(l) + acrossFront(r)) / 2, (upFront(t) + upFront(b)) / 2, -0.03, ...size, 0, 0, [
        l / tileWidth,
        t / tileHeight,
        (r - l) / tileWidth,
        (b - t) / tileHeight,
      ]);
    }
    if (door?.slide) {
      const [l, t, r, b] = door.hole;
      const leaf = [l, t, 845 - door.slide, b];
      painted(index, leaf, acrossFront((leaf[0] + leaf[2]) / 2 + door.slide), -0.045);
      box(reveal, acrossFront(l + door.slide) - 0.012, (upFront(t) + upFront(b)) / 2, -0.07, 0.03, upFront(t) - upFront(b), 0.05);
    } else if (door?.swing) {
      const [l, t, r, b] = door.hole;
      const width = acrossFront(r) - acrossFront(l);
      const x = acrossFront(r) - 0.03 - (Math.cos(door.swing) * width) / 2;
      const z = -0.06 - (Math.sin(door.swing) * width) / 2;
      painted(index, door.hole, x, z, -door.swing);
      const y = (upFront(t) + upFront(b)) / 2;
      box(reveal, acrossFront(r) - 0.03 - Math.cos(door.swing) * width, y, -0.06 - Math.sin(door.swing) * width, 0.03, upFront(t) - upFront(b), 0.055, 0, -door.swing);
    }

    // The whole front stays clickable, including its openings.
    const target = new THREE.Mesh(new THREE.PlaneGeometry(frontWidth, frontHeight));
    target.position.set(0, 1.62, 0.012);
    target.applyMatrix4(local);
    target.updateMatrixWorld();
    target.userData.index = index;
    targets.push(target);
  }

  function barberPole(room, x, z) {
    box(0x86a596, acrossFront(61), upFront(127), 0.03, 0.55, 1.42, 0.05);
    for (const y of [1.73, 2.68]) box(ink, x, y, z / 2 + 0.03, 0.06, 0.06, z);
    const stripes = paint(256, 256, (c, w, h) => {
      c.fillStyle = '#f7ead2';
      c.fillRect(0, 0, w, h);
      for (let i = -2; i < 4; i++) {
        c.fillStyle = i % 2 ? '#c63528' : '#2f5fa6';
        c.beginPath();
        c.moveTo(0, i * 128);
        c.lineTo(w, i * 128 + 256);
        c.lineTo(w, i * 128 + 310);
        c.lineTo(0, i * 128 + 54);
        c.fill();
      }
    });
    stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
    stripes.repeat.set(1, 1.6);
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.135, 0.84, 28, 1, true),
      new THREE.MeshBasicMaterial({ map: stripes, color: 0xf2dcbd }),
    );
    room.actions.push((time) => (stripes.offset.y = -time * 0.16));
    tube.position.set(x, 2.2, z);
    tube.applyMatrix4(local);
    scene.add(tube);
    for (const s of [-1, 1]) {
      pole(0x59636c, x, 2.2 + s * 0.46, z, 0.18, 0.09);
      pole(0xa9b0b0, x, 2.2 + s * 0.41, z, 0.19, 0.028);
      add(globe, 0x3a434d, x, 2.2 + s * 0.51, z, 0.15, 0.13, 0.15);
      add(globe, 0xa9b0b0, x, 2.2 + s * 0.66, z, 0.034, 0.05, 0.034);
    }
    bloom(x, 2.2, z + 0.16, 1.15);
  }

  // Lanterns and curtains, kept to the two Japanese shops.
  function japaneseHouse(shop, index) {
    for (const side of [-1, 1]) {
      box(ink, side * 2.94, 2.95, 0.43, 0.058, 0.06, 0.82);
      pole(ink, side * 2.94, 2.82, 0.8, 0.02, 0.29);
      lantern(side * 2.94, 2.35, 0.795, index === 3);
    }
    if (index === 0) {
      box(0x4a2f22, acrossFront(63), upFront(176), 0.02, 0.17, 1.5, 0.07);
      const width = 4.01;
      pole(timber, -0.8, 2.97, 0.7, 0.04, width + 0.32, 0, halfPi);
      const cloth = new THREE.MeshBasicMaterial({ map: curtain(), side: THREE.DoubleSide, alphaTest: 0.6 });
      hangInWind(cloth);
      for (let i = 0; i < 5; i++) {
        const x = -0.8 + ((i - 2) * width) / 5;
        drape(cloth, x, 2.675, 0.696, width / 5 - 0.012, 0.65, (random() - 0.6) * 0.13, 0, [i / 5, 0, 0.2, 1]);
      }
      return;
    }
    // Split curtain hung over the sliding doors. It dims at night with the other fronts.
    const cloth = facades[index].clone();
    hangInWind(cloth);
    facades.push(cloth);
    for (const [l, r, tilt] of [
      [600, 672, 0.05],
      [676, 772, -0.03],
      [779, 848, 0.04],
    ]) {
      painted(index, [l, 56, r, 186], acrossFront((l + r) / 2), 0.16, tilt, cloth);
    }
    pole(0xb87a3c, acrossFront(724), upFront(50), 0.16, 0.022, 2.02, 0, halfPi);
  }

  function shopfront(shop, index) {
    const w = 6.38;
    for (const side of [-1, 1]) box(timber, side * 3.13, 1.69, -1.03, 0.11, 3.08, 2.02);
    box(timber, 0, 3.15, -1.22, w, 0.16, 2.4);
    box(shop.paint, 0, 2.99, 0.05, w + 0.13, 0.34, 0.22);
    box(ink, 0, 0.24, 0.095, w, 0.12, 0.22);
    facade(index);
    const room = new Room(lights, local, roomHalo);
    furnish(room, index);
    if (shop.japanese) {
      japaneseHouse(shop, index);
      // The ledge outside shares the wood and lamplight of the counter within.
      room.box(0x7a4a30, -0.82, 1.21, 0.24, 4.03, 0.108, 0.54, planks);
      room.box(0xb6713f, -0.82, 1.275, 0.24, 4.1, 0.04, 0.56, { ...wood, gloss: 0.25 });
    }
    house(index, local, circuit.power);
    fronts[index](tools, room);
    corner(tools, room, index);
    room.finish(scene);
    rooms.push(room);
    pool(-0.9, 0.64, 4.45, 1.52);
    pool(2.04, 0.81, 2, 1.55);
    shade(0, 0.04, 6.91, 1.18);
  }
  const tools = {
    climate,
    scene,
    local,
    box,
    pole,
    lamp,
    add,
    panel,
    bloom,
    pool,
    shade,
    plant,
    pot,
    stool,
    luckyCat,
    bicycle,
    vendingMachine,
    barberPole,
    acrossFront,
    upFront,
    get lightMaterial() {
      return circuit.lamp;
    },
    cone: new THREE.CylinderGeometry(0.12, 1, 1, 20),
  };

  // A continuous octagonal pavement with a flared outer edge at each corner.
  function sidewalk() {
    const depth = 1.94;
    const width = 2 * (radius + depth) * Math.tan(step / 2);
    const slab = panel(pavement, 0, 0.21, depth / 2, width, depth, -halfPi);
    const pos = slab.geometry.attributes.position;
    for (let i = 0; i < 2; i++) pos.setX(i, Math.sign(pos.getX(i)) * halfWidth);
    // Dark ground in the gaps between neighbouring buildings.
    box(0x22333e, 0, 0.19, -1.1, 8.2, 0.02, 2.2);
    box(0x27323c, 0, 0.09, depth - 0.046, width, 0.21, 0.1);
    for (let i = 0; i < 16; i++) {
      box(0x677179, ((i - 7.5) * width) / 16, 0.127, depth, width / 16 - 0.018, 0.17, 0.12);
    }
  }

  function cables() {
    const x = 3.66,
      z = 1.16;
    const points = [];
    const start = new THREE.Vector3(x, 6.29, z).applyMatrix4(local);
    const end = start.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), step);
    for (const offset of [0, 0.24, 0.63]) {
      for (let j = 0; j <= 20; j++) {
        const t = j / 20;
        const p = start.clone().lerp(end, t);
        p.y -= offset + (0.27 + offset * 0.69) * 4 * t * (1 - t);
        points.push(p);
      }
      const path = new THREE.CatmullRomCurve3(points.slice());
      if (offset === 0.63) wires.push(path);
      const wire = new THREE.TubeGeometry(path, 22, 0.013, 5, false);
      scene.add(new THREE.Mesh(wire, wireMaterial));
      points.length = 0;
      box(ink, x, 6.29 - offset, z, 0.78, 0.057, 0.083);
      for (const dx of [-0.31, 0.31]) pole(0x545b69, x + dx, 6.38 - offset, z, 0.034, 0.143);
    }
    pole(0x303039, x, 3.35, z, 0.079, 6.38);
    for (const y of [0.64, 0.84, 2.91, 5.65]) pole(ink, x, y, z, 0.094, 0.14);
    pole(0x444449, x + 0.19, 5.62, z, 0.152, 0.52);
    box(timber, x, 4.8, z + 0.12, 0.043, 0.65, 0.052, -0.93);
    box(ink, x, 4.55, z + 0.32, 0.083, 0.07, 0.72);
    box(ink, x, 4.48, z + 0.7, 0.49, 0.104, 0.26);
    lamp(0xffe2a3, x, 4.42, z + 0.705, 0.21, 0.034, 0.105);
    bloom(x, 4.37, z + 0.8, 1.39);
  }

  for (const [index, shop] of shops.entries()) {
    local.makeRotationY(step * index).multiply(new THREE.Matrix4().makeTranslation(0, 0, radius));
    circuit = circuits[index];
    places.push(local.clone());
    sidewalk();
    shopfront(shop, index);
    cables();
    treetop(index % 2, 2.56, -3.72, 4.8 + random(), index === 7 ? 7.69 : 4.55 + random() * 1.85);
    if (shop.japanese) plant(2, -3.5, 0.2, 0.29, 1.02, 0.95);
    await yieldPage();
  }

  // A distant hedgerow and rail close the view through the side streets.
  for (let i = 0; i < 32; i++) {
    local.makeRotationY((i * Math.PI) / 16).multiply(new THREE.Matrix4().makeTranslation(0, 0, -27));
    plant(2, 0, -1.5, 0, 10, 5.1 + random() * 2.6);
    plant(i % 2, 1, -3.5, -3, 12, 10 + random() * 3);
    box(timber, 0, 0.98, 1, 5.2, 0.16, 0.18);
    box(timber, 0, 0.39, 1, 5.2, 0.12, 0.13);
    for (const x of [-1.28, 1.28]) pole(ink, x, 0.58, 1, 0.1, 1.26);
  }

  for (const { shape, material, items } of batches.values()) {
    const mesh = new THREE.InstancedMesh(shape, material, items.length);
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    scene.add(mesh);
  }

  const walkers = passersBy(scene, lights, climate, { radius, circuits, halo: roomHalo });
  const animals = wildlife(scene, climate, places, wires);
  const waiting = new Set([...rooms, walkers]);
  const arrivals = new Set();
  function populate(schedule) {
    texture('garden').then(map => {
      foliage.map = map;
      foliage.visible = true;
      arrivals.add(leaves);
      schedule();
    }).catch(error => console.warn('Garden unavailable', error));
    loadPeople('/cache/models/people.bin.gz', () => {
      for (const room of waiting) {
        if (!room.people.every(person => person.geometry.index)) continue;
        waiting.delete(room);
        for (const mesh of room.characters) mesh.visible = true;
        arrivals.add(room.arrival);
        schedule();
      }
    }).catch(error => console.warn('People unavailable', error));
    finishSigns(schedule).catch(error => console.warn('Sign lettering unavailable', error));
  }
  function reveal(dt, reduced) {
    for (const fade of arrivals) {
      fade.value = reduced ? 1 : Math.min(1, fade.value + dt * 3);
      if (fade.value === 1) arrivals.delete(fade);
    }
    return arrivals.has(leaves);
  }
  return { populate, reveal, animals, walkers, trees, targets, rooms, lights, lit: facades, circuits, places, foliage, pavement };
}
