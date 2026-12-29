// Small things left behind by the last customer. All measurements are in the
// shop's local frame. Reuse the room's instanced shapes and existing sign fonts.
import * as THREE from 'three';
import { paint, type } from './paint.js';
import { bread, china, enamel, floorY, metal, plaster, wood } from './rooms.js';

const half = Math.PI / 2;
const brass = 0xd7a659;
const paper = 0xf5e4bb;
const ink = 0x302531;

// A small print, mounted like the menu boards. Keep these out of the reflection pass.
function print(r, map, x, y, z, w, h, tilt = 0, skew = 0) {
  const panel = r.plate(map, x, y, z, w, h);
  panel.matrix.multiply(new THREE.Matrix4().makeRotationX(tilt));
  panel.matrix.multiply(new THREE.Matrix4().makeRotationZ(skew));
  panel.material.color.set(0xefd9ba);
  panel.layers.set(1);
}

function lettering(c, text, x, y, size, font, color) {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.font = type(size, font);
  c.fillText(text, x, y);
}

function mori(r) {
  // A place set for one on the outside counter. A three-colour rice dumpling
  // skewer rests across a speckled blue dish, alongside a hot milky coffee.
  const y = 1.295;
  r.at(-1.04, y, 0.27, -0.14, () => {
    r.turn('plate', 0x789594, 0, 0, 0, 0.156, 0.023, china);
    r.rod(0xd8ac68, [-0.135, 0.055, 0], [0.21, 0.055, 0], 0.004);
    [0x96af65, 0xffebcc, 0xeaab91].forEach((color, i) => {
      r.ball(color, (i - 1) * 0.084, 0.056, 0, 0.043, 0.042, 0.045, plaster);
    });
  });
  r.at(-0.68, y, 0.28, 0.12, () => {
    r.turn('plate', paper, 0, 0, 0, 0.119, 0.02, china);
    r.turn('cup', 0xebe2cd, 0, 0.013, 0, 0.081, 0.105, china);
    r.add('ring', paper, 0.084, 0.069, 0, 0.033, 0.034, 0.064, china);
    r.turn('cylinder', 0x985532, 0, 0.1, 0, 0.071, 0.005);
    r.add('ring', 0xffe4b4, 0, 0.106, 0, 0.056, 0.056, 0.022, china, half);
    r.steam(0, 0.116, 0, 0.16);
  });
}

function dockside(r) {
  // Valve radio on the sill. Walnut case, cloth grille and a brass tuning dial.
  r.at(0.52, 1.02, -0.231, -0.1, () => {
    for (const x of [-0.175, 0.175]) r.box(ink, x, 0.014, 0, 0.045, 0.028, 0.14);
    r.box(0x81412a, 0, 0.165, 0, 0.48, 0.282, 0.206, wood);
    r.box(0xd39955, 0, 0.165, 0.105, 0.442, 0.241, 0.009, wood);
    r.box(0x4e352a, -0.076, 0.165, 0.111, 0.255, 0.215, 0.006);
    for (let i = 0; i < 10; i++) r.box(0xc98c55, -0.077, 0.072 + i * 0.021, 0.117, 0.243, 0.009, 0.01);
    r.add('cylinder', ink, 0.137, 0.206, 0.11, 0.066, 0.014, 0.066, enamel, half);
    r.add('arch', paper, 0.137, 0.198, 0.126, 0.052, 0.054, 0.02);
    r.rod(0xef6c32, [0.137, 0.19, 0.127], [0.106, 0.246, 0.127], 0.005);
    for (const x of [0.103, 0.169]) r.add('cylinder', brass, x, 0.091, 0.11, 0.023, 0.027, 0.023, metal, half);
    r.rod(0xbfb6a1, [-0.164, 0.286, -0.06], [-0.32, 0.65, -0.06], 0.004, metal);
  });

  // A felt hat on a peg between the two mirrors.
  r.at(0.7, 1.74, -3.89, 0, () => {
    r.rod(brass, [0, 0.08, -0.06], [0, 0.08, 0.135], 0.018, metal);
    r.add('cylinder', 0x684330, 0, 0, 0.117, 0.197, 0.014, 0.171, plaster, 1.25);
    r.add('dome', 0x8c5939, 0, 0, 0.117, 0.116, 0.139, 0.114, plaster, 1.25);
    r.add('cylinder', 0x38222a, 0, 0.007, 0.138, 0.118, 0.035, 0.116, plaster, 1.25);
  });
  // Short curls that have landed outside the chair base.
  for (let i = 0; i < 26; i++) {
    const d = 0.39 + (i % 7) * 0.026;
    const a = i * 2.4;
    r.add(
      'arch',
      i % 3 ? 0x39251c : 0x66382a,
      1.28 + Math.cos(a) * d,
      floorY + 0.005,
      -1.5 + Math.sin(a) * d,
      0.024,
      0.009,
      0.017,
      plaster,
      half,
      i * 3.8,
    );
  }
}

function wildStem(r) {
  // One bunch has been claimed. Fold the paper round the existing roses,
  // keeping the watering can's path to the green bucket clear.
  r.at(-0.56, floorY + 0.74, -0.4, 0, () => {
    r.add('drum', 0xc38e54, 0, 0.338, 0, 0.207, 0.31, 0.177, plaster, Math.PI);
    r.box(0xe4b779, -0.064, 0.211, 0.142, 0.18, 0.265, 0.009, plaster, 0.17, -0.27, 0.39);
    r.box(0xf1cc8a, 0.07, 0.208, 0.151, 0.165, 0.28, 0.009, plaster, 0.2, 0.25, -0.43);
    r.turn('cylinder', 0x526344, 0, 0.099, 0, 0.165, 0.027);
    r.rod(0x72502e, [0.04, 0.12, 0.169], [0.113, 0.196, 0.207], 0.004);
    const tag = paint(192, 108, (c) => {
      c.fillStyle = '#ffefc1';
      c.fillRect(0, 0, 192, 108);
      c.fillStyle = '#855737';
      c.beginPath();
      c.arc(14, 53, 6, 0, 7);
      c.fill();
      lettering(c, 'For Jo', 104, 75, 62, 'Caveat Brush', '#5b332c');
    });
    print(r, tag, 0.193, 0.183, 0.208, 0.195, 0.109, 0, -0.15);
  });
  for (let i = 0; i < 15; i++) {
    const x = -1.56 + ((i * 0.347) % 1.72);
    r.add(
      'leaf',
      [0xc45739, 0xffbe51, 0xffdda7][i % 3],
      x,
      0.981,
      -0.248 - 0.025 * Math.sin(i * 2),
      0.015,
      0.031,
      0.043,
      plaster,
      0,
      i * 2.4,
      -half,
    );
  }
}

function yoru(r) {
  // A brass clip holds the next number at the end of the outside counter.
  r.at(0.148, 1.295, 0.23, -0.19, () => {
    r.turn('dome', 0x482b20, 0, 0, 0, 0.077, 0.046, wood);
    r.rod(brass, [0, 0.02, 0], [0, 0.244, 0], 0.007, metal);
    const ticket = paint(160, 210, (c) => {
      c.fillStyle = '#ffe6b4';
      c.fillRect(0, 0, 160, 210);
      c.fillStyle = '#ad3924';
      c.fillRect(0, 0, 160, 52);
      lettering(c, '夜', 80, 41, 36, 'Potta One', '#fff0c7');
      lettering(c, '18', 80, 162, 112, 'League Gothic', '#60231d');
      for (let i = 0; i < 11; i++) c.fillRect(8 + i * 14, 183, 7, 3);
    });
    print(r, ticket, 0, 0.169, 0.011, 0.147, 0.19);
    r.box(brass, 0, 0.26, 0.016, 0.047, 0.02, 0.012, metal);
  });
  // A little crock of chilli oil, its lid set to one side.
  r.at(-1.68, 1.295, 0.31, 0, () => {
    r.turn('jar', 0x852e1f, 0, 0, 0, 0.083, 0.149, china);
    r.turn('cylinder', 0xe8b464, 0, 0.06, 0, 0.084, 0.034, china);
    r.turn('cylinder', 0x3c211c, 0, 0.148, 0, 0.06, 0.004);
    r.rod(0x54291e, [0, 0.15, 0], [-0.072, 0.269, 0], 0.007, wood);
    r.turn('dome', 0xad4127, 0.145, 0, 0.012, 0.065, 0.032, china);
    r.ball(0x3c211c, 0.145, 0.036, 0.012, 0.018);
  });
}

function port(r) {
  // Someone has folded the paper over the edge of the counter.
  r.at(-1.095, 1.181, -0.347, 0, () => {
    const news = paint(384, 256, (c, w, h) => {
      c.fillStyle = '#dfd3b9';
      c.fillRect(0, 0, w, h);
      lettering(c, 'Liverpool Post', 192, 62, 64, 'Pirata One', '#302c2b');
      c.fillRect(12, 74, 360, 5);
      lettering(c, 'FERRY RETURNS', 117, 111, 37, 'League Gothic', '#302c2b');
      c.fillStyle = '#81766a';
      c.fillRect(13, 119, 205, 123);
      c.fillStyle = '#dbcfb7';
      c.fillRect(30, 174, 164, 26);
      c.fillRect(60, 153, 96, 21);
      c.fillStyle = '#453c37';
      c.fillRect(86, 127, 20, 26);
      c.fillRect(22, 200, 183, 11);
      for (let i = 0; i < 8; i++) c.fillRect(44 + 18 * i, 182, 10, 8);
      for (let i = 0; i < 18; i++) c.fillRect(232, 89 + i * 9, 140 - ((i * 7) % 37), 4);
    });
    r.box(0xe5d5b2, 0, 0.002, -0.05, 0.362, 0.006, 0.11);
    r.box(0xc7bca0, 0, -0.109, 0.008, 0.362, 0.226, 0.006, plaster, -0.037);
    print(r, news, 0, -0.109, 0.013, 0.362, 0.226, -0.037);
  });
  // A sip, a trace of russet on the rim of the cup and a postcard from the coast.
  r.turn('cylinder', 0x693321, 0.08, 1.255, -0.47, 0.054, 0.005);
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.087;
    r.ball(
      0xb64939,
      0.08 + 0.064 * Math.sin(a),
      1.274,
      -0.47 + 0.064 * Math.cos(a),
      0.005,
      0.006 - Math.abs(i) * 0.001,
      0.003,
    );
  }
  const card = paint(256, 168, (c) => {
    c.fillStyle = '#ffe6b1';
    c.fillRect(0, 0, 256, 168);
    c.fillStyle = '#5fa6ac';
    c.fillRect(9, 9, 238, 150);
    c.fillStyle = '#ffbf52';
    c.beginPath();
    c.arc(177, 67, 43, 0, 7);
    c.fill();
    c.fillStyle = '#236578';
    c.fillRect(9, 94, 238, 65);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#ce5731' : '#ffcf80';
      c.fillRect(9 + i * 13, 92 - i * 4, 17, 65 + i * 4);
    }
    lettering(c, 'Napoli', 170, 144, 62, 'Playball', '#fff2d5');
  });
  print(r, card, -0.22, 1.56, -0.583, 0.286, 0.188, 0, 0.09);
  r.box(brass, -0.212, 1.645, -0.604, 0.04, 0.026, 0.054, metal);
}

export function bookCat(r, x, y, z) {
  // A charcoal kitten sprawled over the atlases, with one paw over the edge.
  const fur = 0x514e59,
    sock = 0xffe9bd;
  r.at(x, y, z, 0.08, () => {
    r.ball(fur, -0.046, 0.105, 0, 0.204, 0.122, 0.143, plaster);
    r.ball(0x59535a, -0.131, 0.074, 0.074, 0.117, 0.078, 0.08, plaster);
    r.ball(fur, 0.112, 0.114, 0.075, 0.115, 0.103, 0.103, plaster);
    r.ball(0xebd6b2, 0.112, 0.12, 0.16, 0.088, 0.053, 0.026, plaster);
    for (const s of [-1, 1]) {
      r.turn('cone', fur, 0.111 + s * 0.067, 0.17, 0.075, 0.049, 0.102, plaster, 0, 0, -s * 0.26);
      r.turn('cone', 0xbc806d, 0.111 + s * 0.074, 0.186, 0.103, 0.025, 0.061, plaster, 0, 0, -s * 0.26);
      r.ball(sock, 0.112 + s * 0.018, 0.089, 0.178, 0.035, 0.028, 0.018);
      r.add('arch', 0x241b23, 0.112 + s * 0.049, 0.136, 0.185, 0.02, 0.009, 0.048, plaster, Math.PI, s * 0.46);
    }
    r.ball(0x8e5047, 0.112, 0.108, 0.198, 0.013, 0.009, 0.006);
    r.ball(sock, 0.078, 0.031, 0.126, 0.046, 0.03, 0.066);
    r.ball(sock, 0.175, 0.024, 0.141, 0.043, 0.037, 0.06);
    // The tail curls back across the spines.
    for (let i = 0; i <= 15; i++) {
      const t = i / 15;
      r.ball(
        i > 12 ? sock : fur,
        -0.219 + 0.225 * t ** 2,
        0.074 - 0.16 * Math.sin(t * 2.2),
        0.072 + 0.135 * Math.sin(t * 1.94),
        0.032,
        0.031,
        0.032,
        plaster,
      );
    }
  });
}

function cornerPage(r) {
  const pick = paint(256, 124, (c) => {
    c.fillStyle = '#ffedbc';
    c.fillRect(0, 0, 256, 124);
    lettering(c, 'Staff pick', 128, 82, 60, 'Kalam', '#295446');
    c.strokeStyle = '#a63b2c';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(25, 103);
    c.quadraticCurveTo(107, 88, 222, 96);
    c.stroke();
  });
  print(r, pick, -1.214, 1.145, -0.286, 0.282, 0.137, -0.19, -0.045);
  r.rod(brass, [-1.214, 0.936, -0.296], [-1.214, 1.159, -0.296], 0.006, metal);
  r.box(0x934329, -1.214, 0.95, -0.296, 0.155, 0.028, 0.054, wood);
  // Red silk marker in the next book, with a brass end.
  r.box(0xb43123, -0.759, 1.319, -0.439, 0.036, 0.044, 0.006, plaster, -0.2);
  r.box(0xb43123, -0.759, 1.338, -0.415, 0.036, 0.006, 0.057);
  r.box(0xb43123, -0.759, 1.269, -0.37, 0.036, 0.14, 0.006, plaster, -0.24);
  r.box(brass, -0.759, 1.203, -0.353, 0.039, 0.015, 0.007, metal);
}

export function lastBuns(r, x, y, z) {
  // The front right bun has sold. Crumbs and a clean circle remain.
  r.at(x, y, z, 0, () => {
    // A little wooden wedge tips the tray towards the window.
    r.box(0x81532a, 0, 0.054, -0.118, 0.42, 0.108, 0.048, wood);
    r.frame.multiply(
      new THREE.Matrix4().makeTranslation(0, 0.065, 0).multiply(new THREE.Matrix4().makeRotationX(0.39)),
    );
    r.box(0x584537, 0, 0.013, 0, 0.476, 0.026, 0.34, enamel);
    r.box(0xd8b57c, 0, 0.028, 0, 0.46, 0.005, 0.32, plaster);
    for (const dx of [-0.148, 0, 0.148]) {
      for (const dz of [-0.079, 0.079]) {
        if (dx > 0 && dz > 0) continue;
        r.ball(0xd78738, dx, 0.072, dz, 0.07, 0.055, 0.069, bread);
        r.add('ring', 0xffda9a, dx, 0.12, dz, 0.031, 0.03, 0.038, plaster, half);
        r.ball(0xa55325, dx, 0.128, dz, 0.012, 0.005, 0.011);
      }
    }
    for (let i = 0; i < 18; i++) {
      r.add(
        'bead',
        i % 3 ? 0xffe9b6 : 0xb57739,
        0.147 + 0.057 * Math.cos(i * 2.4),
        0.033,
        0.08 + 0.054 * Math.sin(i * 2.4),
        0.007,
        0.004,
        0.005,
      );
    }
  });
}

function goldenCrust(r) {
  // A drawing taped to the glass at child height.
  const drawing = paint(256, 206, (c) => {
    c.fillStyle = '#ffefc9';
    c.fillRect(0, 0, 256, 206);
    c.lineCap = c.lineJoin = 'round';
    const stroke = (color, ...points) => {
      c.strokeStyle = color;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.lineWidth = 2 + k;
        points.forEach(([x, y], i) => c.lineTo(x + 1.7 * Math.sin(i * 6.8 + k), y + 1.4 * Math.cos(i + k)));
        c.stroke();
      }
    };
    stroke('#97512c', [53, 98], [70, 165], [192, 161], [209, 96]);
    for (const x of [79, 105, 131, 157, 183]) stroke('#cc7940', [x, 110], [x * 0.84 + 20, 151]);
    stroke(
      '#df7949',
      [59, 99],
      [41, 78],
      [59, 61],
      [87, 60],
      [107, 39],
      [146, 36],
      [167, 59],
      [196, 55],
      [219, 77],
      [206, 100],
      [57, 100],
    );
    stroke('#bc4034', [128, 40], [110, 23], [124, 14], [141, 19], [128, 40]);
    stroke('#368792', [16, 184], [101, 180], [212, 185], [235, 177]);
    for (let i = 0; i < 12; i++)
      stroke(i % 2 ? '#5480ad' : '#dcac31', [66 + i * 12, 74 + (i % 3) * 8], [72 + i * 12, 68 + (i % 3) * 8]);
    lettering(c, 'Sam', 215, 158, 32, 'Kalam', '#5275a2');
  });
  print(r, drawing, -1.738, 1.25, -0.04, 0.33, 0.266, 0, -0.09);
  for (const s of [-1, 1])
    r.box(0xe4c489, -1.738 + s * 0.119, 1.379 - s * 0.011, -0.036, 0.081, 0.03, 0.003, plaster, 0, 0, s * 0.44);
}

function bSide(r) {
  // A coffee left on the street speaker. A dark coaster keeps it off the veneer.
  r.at(0.79, 1.21, 0.52, -0.12, () => {
    r.turn('cylinder', 0x191826, 0, 0, 0, 0.126, 0.012);
    r.turn('cylinder', 0xe8a837, 0, 0.012, 0, 0.072, 0.143, enamel);
    r.add('ring', 0xe8a837, -0.072, 0.083, 0, 0.041, 0.045, 0.082, enamel);
    r.turn('cylinder', 0x412526, 0, 0.155, 0, 0.064, 0.002);
    for (let i = 0; i < 3; i++) r.turn('cylinder', 0x482d47, 0, 0.042 + i * 0.021, 0, 0.073, 0.009);
  });
  // A two-colour screen print for a local show. One ticket is still pinned to it.
  const gig = paint(256, 360, (c) => {
    c.fillStyle = '#312644';
    c.fillRect(0, 0, 256, 360);
    lettering(c, 'LOW TIDE', 128, 77, 78, 'League Gothic', '#ffba4b');
    c.save();
    c.beginPath();
    c.arc(128, 183, 94, 0, 7);
    c.clip();
    c.fillStyle = '#ed7047';
    c.fillRect(0, 83, 256, 220);
    for (let i = 0; i < 10; i++) {
      c.beginPath();
      c.lineWidth = 8;
      c.strokeStyle = i % 2 ? '#ffba4b' : '#312644';
      for (let x = 0; x < 257; x += 2) c.lineTo(x, 168 + i * 12 + Math.sin(x * 0.05 + i * 0.29) * 15);
      c.stroke();
    }
    c.restore();
    lettering(c, 'FRI  8PM', 128, 332, 51, 'League Gothic', '#ffba4b');
  });
  print(r, gig, -2.39, 1.959, -0.077, 0.48, 0.675, 0, 0.038);
  r.box(brass, -2.407, 2.281, -0.064, 0.097, 0.041, 0.008, metal);
  r.at(-2.16, 1.64, -0.068, 0, () => {
    r.box(0xe8ad53, 0, 0, 0, 0.229, 0.09, 0.005, plaster, 0, 0, -0.18);
    for (let i = -3; i <= 3; i++) r.box(ink, 0.074 + i * 0.006, -0.014, 0.004, 0.003, 0.056, 0.001);
    r.ball(0x9c3a27, -0.064, 0.025, 0.005, 0.011, 0.011, 0.005);
  });
}

export const stories = [mori, dockside, wildStem, yoru, port, cornerPage, goldenCrust, bSide];
