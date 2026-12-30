import { asset, yieldPage } from './assets.js';
import * as THREE from 'three';

const later = new Set();
const redraws = [];
let pending;

export function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const outer = pending;
  pending = new Set();
  const render = () => draw(canvas.getContext('2d'), width, height);
  render();
  const needed = pending;
  pending = outer;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  if (needed.size) redraws.push({ needed, render: () => {
    canvas.width = width;
    render();
    map.needsUpdate = true;
  } });
  return map;
}

const serif = 'Georgia, "Times New Roman", serif';
const kanji = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif';

// Every shop has its own sign writer. The files are in public/fonts/signs.
const faces = [
  'Yuji Syuku', 'Klee One', 'Holtwood One SC', 'Rye', 'Caveat Brush', 'Potta One', 'Limelight', 'Playball',
  'Federo', 'Pirata One', 'IM Fell English', 'Shrikhand', 'Kalam', 'Monoton', 'Tilt Neon', 'League Gothic',
];
export function type(size, face, fallback = serif) {
  if (later.has(face)) pending?.add(face);
  return `${size}px "${face}", ${fallback}`;
}

async function loadFace(name) {
  const file = name.toLowerCase().replaceAll(' ', '');
  const face = new FontFace(name, `url(${asset('/fonts/signs/' + file + '.woff2')}) format("woff2")`);
  try {
    document.fonts.add(await face.load());
  } catch (error) {
    console.warn('Using plain sign lettering', error);
  }
}

export function loadFaces(narrow) {
  const first = ['Yuji Syuku', 'Klee One'];
  if (!narrow) first.push('Holtwood One SC', 'Rye', 'Monoton', 'Tilt Neon', 'League Gothic');
  for (const name of faces) if (!first.includes(name)) later.add(name);
  return Promise.all(first.map(loadFace));
}

export async function finishSigns(schedule) {
  const fonts = new Map([...later].map(name => [name, loadFace(name)]));
  await Promise.all(redraws.splice(0).map(async ({ needed, render }) => {
    await Promise.all([...needed].map(name => fonts.get(name)));
    await yieldPage();
    render();
    schedule();
  }));
  later.clear();
}

/* Signs. Each shop letters its own way. */

// What a sign writer paints either side of the name.
const flourishes = {
  // Barber: a fan of rays.
  rays: (c) => {
    for (let i = -2; i <= 2; i++) {
      c.save();
      c.rotate(i * 0.34);
      c.beginPath();
      c.moveTo(12, 0);
      c.lineTo(46, -5);
      c.lineTo(52, 0);
      c.lineTo(46, 5);
      c.fill();
      c.restore();
    }
  },
  // Florist: a loose sprig.
  sprig: (c) => {
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(0, 12);
    c.quadraticCurveTo(40, 10, 82, -14);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const t = 0.15 + i * 0.16;
      c.save();
      c.translate(82 * t, 12 - 26 * t * t);
      c.rotate((i % 2 ? 0.75 : -1.05) - t * 0.4);
      c.beginPath();
      c.ellipse(13, 0, 14, 5.5 - t * 2, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  },
  // Espresso bar: stepped lines.
  deco: (c) => {
    for (const [y, l] of [[-18, 64], [-6, 96], [6, 96], [18, 64]]) c.fillRect(0, y - 2, l, 4);
  },
  // Bookshop: a printer's lozenge.
  lozenge: (c) => {
    for (const [x, r] of [[14, 9], [38, 15], [62, 9]]) {
      c.beginPath();
      c.moveTo(x - r, 0);
      c.quadraticCurveTo(x, 0, x, -r * 1.3);
      c.quadraticCurveTo(x, 0, x + r, 0);
      c.quadraticCurveTo(x, 0, x, r * 1.3);
      c.quadraticCurveTo(x, 0, x - r, 0);
      c.fill();
    }
  },
  // Bakery: an ear of wheat.
  wheat: (c) => {
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(76, 0);
    c.stroke();
    for (let i = 0; i < 5; i++) {
      for (const side of [-1, 1]) {
        c.save();
        c.translate(22 + i * 12, 0);
        c.rotate(side * 0.6);
        c.beginPath();
        c.ellipse(10, side * 3, 11, 5, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
  },
};

export function paintedSign(text, { back, ink, face, size = 74, shade = '#00000080', depth = 4, spacing = 0, rule, ends, width = 1024, height = 128, drop = 0 }) {
  return paint(width * 2, height * 2, (c, W, H) => {
    c.scale(2, 2);
    const [w, h] = [width, height];
    c.fillStyle = back;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? '#0000000c' : '#ffffff0a';
      c.fillRect((i * 97.3) % w, (i * 41.7) % h, 30 + (i % 50), 1.5);
    }
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = type(size, face);
    if ('letterSpacing' in c) c.letterSpacing = spacing + 'px';
    // Centre the ink itself, as these faces sit at very different heights.
    const m = c.measureText(text);
    const room = w - (ends ? 260 : 60);
    const fit = Math.min(1, room / m.width);
    const y = h / 2 + ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2) * fit + drop;
    const write = (dx, dy) => {
      c.save();
      c.translate(w / 2 + (spacing / 2) * fit + dx, y + dy);
      c.scale(fit, fit);
      c.fillText(text, 0, 0);
      c.restore();
    };
    c.fillStyle = shade;
    for (let i = depth * 2; i > 0; i--) write(i / 2, i / 2);
    const gold = c.createLinearGradient(0, h * 0.18, 0, h * 0.84);
    gold.addColorStop(0, '#ffffff');
    gold.addColorStop(0.5, '#ffffff00');
    gold.addColorStop(1, '#00000000');
    c.fillStyle = ink;
    write(0, 0);
    c.globalAlpha = 0.3;
    c.fillStyle = gold;
    write(0, 0);
    c.globalAlpha = 1;
    c.fillStyle = c.strokeStyle = ink;
    c.lineCap = 'round';
    if (ends) {
      const reach = (m.width * fit) / 2 + 22;
      for (const s of [-1, 1]) {
        c.save();
        c.translate(w / 2 + s * reach, h / 2);
        c.scale(s, 1);
        flourishes[ends](c);
        c.restore();
      }
    }
    if (rule) {
      c.lineWidth = 2.5;
      c.strokeRect(11, 9, w - 22, h - 18);
      if (rule === 'double') {
        c.lineWidth = 1.2;
        c.strokeRect(17, 15, w - 34, h - 30);
      }
    }
  });
}

export function japaneseSign(name, reading, { face, back = ['#4a2f24', '#352019'], ink = '#ffe0ab', size = 104, small = 34, frame = true }) {
  return paint(1024, 448, (c) => {
    c.scale(2, 2);
    const [w, h] = [512, 224];
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, back[0]);
    g.addColorStop(1, back[1]);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      c.fillStyle = i % 2 ? '#00000014' : '#ffffff08';
      c.fillRect((i * 97.3) % w, (i * 41.7) % h, 60 + (i % 90), 1.2);
    }
    if (frame) {
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.strokeRect(11, 11, w - 22, h - 22);
    }
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = type(size, face, kanji);
    c.fillText(name, w / 2, 92, 460);
    c.font = type(small, face, kanji);
    if ('letterSpacing' in c) c.letterSpacing = '7px';
    c.fillText(reading, w / 2 + 3, 180, 440);
  });
}

export function banner(text) {
  return paint(192, 768, (c, w, h) => {
    c.fillStyle = '#b32c22';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#f5e6c8';
    c.beginPath();
    c.arc(w / 2, 92, 58, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#b32c22';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = type(70, 'Potta One', kanji);
    c.fillText('夜', w / 2, 96);
    c.fillStyle = '#f5e6c8';
    c.font = type(130, 'Potta One', kanji);
    [...text].forEach((letter, i) => {
      c.save();
      c.translate(w / 2, 232 + i * 128);
      // The long-vowel mark runs downward in vertical text.
      if (letter === 'ー') c.rotate(Math.PI / 2);
      c.fillText(letter, 0, 0);
      c.restore();
    });
  });
}

// Real, readable boards: a heading, priced lines and a closing note.
// The heading is in the shop's sign lettering, the lines in its everyday hand.
export function menuBoard({ title, lines, note, style = 'chalk', head, body, size = 58, small = 36, width = 400, height = 560 }) {
  const looks = {
    chalk: { back: '#1d2826', ink: '#f3e6cd', accent: '#e8b45a' },
    paper: { back: '#f0e0bf', ink: '#3a2419', accent: '#a5402c' },
    enamel: { back: '#23435a', ink: '#f7efdc', accent: '#eec56c' },
    cream: { back: '#f6ecd6', ink: '#234a42', accent: '#b03a2e' },
    slate: { back: '#2b2d26', ink: '#efe6cf', accent: '#d98a4a' },
  };
  const { back, ink, accent } = looks[style];
  return paint(width * 1.5, height * 1.5, (c) => {
    c.scale(1.5, 1.5);
    const [w, h] = [width, height];
    c.fillStyle = back;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = accent;
    c.lineWidth = 3;
    c.strokeRect(14, 14, w - 28, h - 28);
    c.textAlign = 'center';
    c.fillStyle = accent;
    c.font = type(size, head);
    c.fillText(title, w / 2, 84, w - 60);
    c.fillRect(w * 0.3, 106, w * 0.4, 3);
    c.fillStyle = ink;
    const gap = (h - 124 - (note ? 78 : 30)) / lines.length;
    lines.forEach(([name, price], i) => {
      const y = 124 + gap * (i + 0.72);
      c.font = type(small, body);
      c.textAlign = price ? 'left' : 'center';
      c.fillText(name, price ? 36 : w / 2, y, price ? w - 145 : w - 64);
      if (price) {
        c.textAlign = 'right';
        c.fillText(price, w - 36, y);
      }
    });
    if (note) {
      c.textAlign = 'center';
      c.fillStyle = accent;
      c.font = type(small * 0.86, body);
      c.fillText(note, w / 2, h - 42, w - 60);
    }
  });
}

export function letterboard(rows) {
  return paint(1024, 176, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff6dd');
    g.addColorStop(1, '#ffe3ae');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#6f5d4155';
    for (const y of [5, h / 2, h - 7]) c.fillRect(0, y, w, 3);
    c.fillStyle = '#1c1a22';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = type(78, 'League Gothic', 'Impact, sans-serif');
    if ('letterSpacing' in c) c.letterSpacing = '10px';
    rows.forEach((row, i) => c.fillText(row, w / 2, h * (0.29 + i * 0.49), w - 50));
  });
}

export function neon(text, color, { face = 'Tilt Neon', width = 1024, height = 300, size = 200, outline = false } = {}) {
  return paint(width, height, (c, w, h) => {
    c.fillStyle = 'black';
    c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.lineJoin = c.lineCap = 'round';
    c.font = type(size, face, 'Poppins, sans-serif');
    const m = c.measureText(text);
    const y = h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    // The letters are drawn as tubes already, so they only need to glow.
    const lit = (style, blur, alpha = 1) => {
      c.fillStyle = c.strokeStyle = style;
      c.shadowColor = color;
      c.shadowBlur = blur;
      c.globalAlpha = alpha;
      c.fillText(text, w / 2, y, w * 0.9);
      if (outline) {
        c.lineWidth = size * 0.05;
        c.beginPath();
        c.roundRect(24, 24, w - 48, h - 48, h * 0.3);
        c.stroke();
      }
    };
    lit(color, 46);
    lit(color, 18);
    lit('#fff4f0', 4, 0.55);
  });
}

export function roundSign(back, ink, draw) {
  return paint(384, 384, (c, w) => {
    c.beginPath();
    c.arc(w / 2, w / 2, w / 2 - 3, 0, Math.PI * 2);
    c.fillStyle = ink;
    c.fill();
    c.beginPath();
    c.arc(w / 2, w / 2, w / 2 - 20, 0, Math.PI * 2);
    c.fillStyle = back;
    c.fill();
    c.fillStyle = c.strokeStyle = ink;
    c.lineCap = c.lineJoin = 'round';
    c.textAlign = 'center';
    draw(c, w);
  });
}

export function poster(back, ink, title, small, shape) {
  return paint(256, 360, (c, w, h) => {
    c.fillStyle = back;
    c.fillRect(0, 0, w, h);
    c.fillStyle = c.strokeStyle = ink;
    c.lineWidth = 9;
    if (shape === 'rings') {
      for (let i = 1; i < 6; i++) {
        c.beginPath();
        c.arc(w / 2, 145, i * 20, 0, Math.PI * 2);
        c.stroke();
      }
    } else if (shape === 'waves') {
      for (let i = 0; i < 8; i++) {
        c.beginPath();
        for (let x = 0; x <= w; x += 6) c.lineTo(x, 55 + i * 25 + Math.sin(x * 0.045 + i * 0.7) * 16);
        c.stroke();
      }
    } else {
      for (let i = 0; i < 12; i++) {
        c.save();
        c.translate(w / 2, 145);
        c.rotate((i * Math.PI) / 6);
        c.beginPath();
        c.moveTo(-9, -32);
        c.lineTo(9, -32);
        c.lineTo(24, -112);
        c.lineTo(-24, -112);
        c.fill();
        c.restore();
      }
    }
    c.textAlign = 'center';
    c.font = type(76, 'League Gothic', 'Impact, sans-serif');
    c.fillText(title, w / 2, h - 52, w - 24);
    c.font = type(27, 'League Gothic', 'Impact, sans-serif');
    if ('letterSpacing' in c) c.letterSpacing = '2px';
    c.fillText(small, w / 2, h - 22, w - 24);
  });
}

/* Walls and roofs, in greys that take their colour from the material. */

// One tile of a painted shopfront, with its paintwork remixed.
export function repaint(image, index, recolour) {
  const map = paint(887, 443, (c, w, h) => {
    c.drawImage(image, (index % 2) * 887, index % 4 > 1 ? 443.5 : 0, 887, 443.5, 0, 0, w, h);
    if (!recolour) return;
    const pixels = c.getImageData(0, 0, w, h);
    const { data } = pixels;
    for (let i = 0; i < data.length; i += 4) recolour(data, i);
    c.putImageData(pixels, 0, 0);
  });
  map.anisotropy = 8;
  return map;
}
const mixTo = (match, [r, g, b], lift = 1) => (d, i) => {
  const amount = Math.min(1, Math.max(0, Number(match(d[i], d[i + 1], d[i + 2]))));
  if (!amount) return;
  const v = ((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255) * lift;
  d[i] += (Math.min(255, r * v) - d[i]) * amount;
  d[i + 1] += (Math.min(255, g * v) - d[i + 1]) * amount;
  d[i + 2] += (Math.min(255, b * v) - d[i + 2]) * amount;
};
export const recolours = [
  null,
  null,
  // Florist: teal to weathered olive.
  mixTo((r, g, b) => b > r * 0.92, [205, 212, 142], 1.0),
  // Ramen: charred timber.
  mixTo((r, g, b) => (175 - r) / 70, [225, 205, 208], 0.86),
  null,
  // Bookshop: grey timber to racing green.
  mixTo((r, g, b) => (185 - r) / 60, [150, 330, 232], 1.05),
  null,
  // Records: red to midnight indigo.
  mixTo((r, g, b) => r > b * 1.15, [215, 205, 440], 1.05),
];
