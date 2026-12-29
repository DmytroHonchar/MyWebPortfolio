import * as THREE from 'three';
import { bread, china, enamel, floorY, glass, metal, plain, planks, plaster, roomDepth, wood } from './rooms.js';
import { cast, during, smooth, track } from './people.js';

// Each act decides what the tools and props do, and the hands follow from that:
// a spout is put over a bucket, a blade on a board, and the fingers close round the handle.
// Heights are measured from the person's own feet, in metres.
const { sin, cos, PI, max, min, abs, floor, hypot } = Math;
const half = PI / 2;
const steel = 0xc4c0b8;
const V = THREE.Vector3;
const hide = (node, shown) => node.scale.setScalar(shown ? 1 : 0.0001);
const mix = (a, b, t) => a + (b - a) * t;
const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const spot = new V();
const turn = new THREE.Quaternion();
const tipped = new THREE.Euler();

// A tool in the fist. Its own Z runs along the handle and out past the thumb, and Y is up.
function tool(r, person, side, slant = 0.8) {
  const node = r.mover(person[`${side}Hand`]);
  node.rotation.x = slant - half;
  node.position.x = side === 'left' ? -0.006 : 0.006;
  return node;
}
// An upright handle in the fist, like a jug's. Its Y is up.
function handle(r, person, side, slant = 0.3) {
  const node = r.mover(person[`${side}Hand`]);
  node.rotation.x = slant;
  node.position.x = side === 'left' ? -0.006 : 0.006;
  return node;
}

// Chopsticks lie in the crook of the thumb and are pinched by the fingertips.
const pinched = [0.035, 0.032, 0.036];
const sticksAlong = [0.41, -0.3, 0.86];
const sticksTip = pinched.map((v, i) => v + sticksAlong[i] * 0.2);
function chopsticks(r, person, color) {
  r.into(person.rightHand, () => {
    for (const s of [-1, 1]) {
      const end = (t, gap) => pinched.map((v, i) => v + sticksAlong[i] * t + (i === 1 ? s * gap : 0));
      r.rod(color, end(-0.085, 0.009), end(0.2, 0.004), 0.0042);
    }
  });
}

// Something that can be picked up and put down. It eases into the hand, so it never jumps.
class Prop {
  constructor(r, person, side, draw, { at = [0, 0, 0], tilt = [0, 0, 0] } = {}) {
    this.person = person;
    this.hand = person[`${side}Hand`];
    this.node = r.mover(person.root);
    this.at = new V(...at);
    this.tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(...tilt));
    this.share = null;
    this.last = 0;
    r.into(this.node, draw);
  }
  update(time, held, home, homeTilt = [0, 0, 0]) {
    const dt = time - this.last;
    this.last = time;
    const goal = held ? 1 : 0;
    if (this.share === null || dt < 0 || dt > 0.6) this.share = goal;
    this.share += max(-dt / 0.16, min(dt / 0.16, goal - this.share));
    const s = smooth(this.share);
    const { node, hand } = this;
    spot.copy(this.at).applyQuaternion(hand.quaternion).add(hand.position);
    node.position.set(...home).lerp(spot, s);
    node.quaternion.setFromEuler(tipped.set(...homeTilt)).slerp(turn.copy(hand.quaternion).multiply(this.tilt), s);
  }
}

// A pinch of something that falls from the fingers and lands at a set height.
function pinchOf(r, parent, colors, count = 14, size = 0.0045) {
  const bits = Array.from({ length: count }, (_, i) => {
    const node = r.mover(parent);
    r.into(node, () => r.add('bead', colors[i % colors.length], 0, 0, 0, size, size * 0.6, size));
    return node;
  });
  return (time, from, ground, on) =>
    bits.forEach((bit, i) => {
      const t = (time * 1.7 + i / count) % 1;
      const y = from.y - 0.02 - t * t * 0.42;
      const shown = on && y > ground;
      hide(bit, shown);
      if (shown) bit.position.set(from.x + sin(i * 2.4) * 0.03 * (0.3 + t), y, from.z + cos(i * 2.4) * 0.03 * (0.3 + t));
    });
}

// A book that really opens. The spine is its Y, and the pages face the reader (-Z).
class Book {
  constructor(r, person, { w = 0.145, h = 0.205, color, crop }) {
    this.person = person;
    this.w = w;
    this.h = h;
    this.node = r.mover(person.root);
    this.halves = [1, -1].map((s) => {
      const node = r.mover(this.node);
      r.into(node, () => {
        r.box(color, (s * w) / 2, 0, 0, w, h, 0.007, plain);
        r.box(0xf6ebd2, s * (w / 2 - 0.003), 0, -0.010, w - 0.008, h - 0.012, 0.014, plain);
        for (let i = 0; i < 9; i++) {
          const long = i === 8 ? 0.05 : w - 0.045;
          r.box(0x8d7f6c, s * (w / 2) + (w - 0.045 - long) / 2, h * 0.36 - i * h * 0.083, -0.0175, long, 0.0028, 0.001, plain);
        }
        // The front cover is on the reader's left, the right way up for whoever looks in.
        if (s > 0 && crop) r.print(crop, w / 2 + 0.004, 0.012, 0.0045, w - 0.035, h - 0.065);
        r.box(0xe0b860, (s * w) / 2, -h * 0.41, 0.0040, w - 0.035, 0.007, 0.002, plain);
      });
      return node;
    });
    this.page = r.mover(this.node);
    r.into(this.page, () => r.box(0xfaf1dc, -w / 2, 0, 0, w - 0.01, h - 0.014, 0.0012, plain));
  }
  // open: 0 shut, 1 flat. leaf: a page on its way from the right side to the left.
  pose(position, tilt, open, leaf = 0) {
    const { node, halves, page } = this;
    node.position.set(...position);
    node.rotation.set(...tilt);
    const fold = mix(half, 0.16, open);
    halves[0].rotation.y = fold;
    halves[1].rotation.y = -fold;
    const flying = leaf > 0.01 && leaf < 0.99;
    hide(page, flying);
    if (flying) page.position.z = -0.018;
    page.rotation.y = -mix(fold, PI - fold, leaf);
  }
  // Fingers go behind the cover and the thumb rests on the page.
  hold(side, y = -0.03) {
    const s = side === 'left' ? 1 : -1;
    turn.copy(this.node.quaternion).multiply(this.halves[s > 0 ? 0 : 1].quaternion);
    const aimed = (v) => new V(...v).applyQuaternion(turn).toArray();
    this.person.aim(side, aimed([-s * 0.72, 0.68, 0.1]), aimed([0, 0, -1]));
    this.person.grip(side, 'edge');
    return this.person.place(side, new V(s * (this.w - 0.006), y, 0.010).applyQuaternion(turn).add(this.node.position), [0, 0.012, 0.022]);
  }
  corner(leaf) {
    const fold = 0.16;
    const a = -mix(fold, PI - fold, leaf);
    return new V(-cos(a) * (this.w - 0.012), this.h * 0.22, sin(a) * (this.w - 0.012) - 0.018).applyQuaternion(this.node.quaternion).add(this.node.position);
  }
}

/* Mori Coffee: a slow pour in circles, a look at the bloom, then a wipe of the counter. */
function mori(r) {
  const top = 1.25;
  r.turn('jar', 0xf5e6cc, 0.5, top, -0.5, 0.085, 0.17, glass);
  r.turn('cylinder', 0x3b1b0d, 0.5, top + 0.006, -0.5, 0.074, 0.075, { gloss: 0.7 });
  r.turn('funnel', 0xf1e4cd, 0.5, top + 0.155, -0.5, 0.085, 0.11, china);
  r.turn('plate', 0xf1e4cd, 0.5, top + 0.15, -0.5, 0.095, 0.012, china);
  r.steam(0.5, top + 0.3, -0.5, 0.2);
  const counter = 1.022;
  const spout = [-0.325, 0.015, 0];
  const staff = cast(r, 'barista', 0.42, -0.98, 0.05, (p, time) => {
    const t = time % 13;
    const pour = during(t, 1, 1.8, 6.2, 6.8);
    const filter = p.from(0.5, top + 0.24, -0.5).toArray();
    // The kettle stands on the counter until it is lifted over the filter.
    const lift = during(t, 0.4, 1.5, 6.5, 7.8);
    const tip = 0.40 * pour;
    p.wield('left', [-sin(tip), cos(tip), 0], [-1, 0, 0.15], 0.3);
    p.grip('left', 'wrap');
    const a = time * 2.6;
    const ring = 0.018 + 0.016 * sin(time * 0.9);
    p.place('left', [filter[0] + ring * cos(a) * pour, filter[1] + 0.055, filter[2] + ring * sin(a) * pour], spout, kettle);
    const over = p.left.toArray();
    p.left.set(...between([0.475, counter + 0.134, 0.32], over, lift));
    p.left.y += 0.05 * sin(PI * lift);

    const wipe = during(t, 8.4, 9.1, 11.6, 12.3);
    const stroke = time * 5.2;
    p.aim('right', [0.18 + 0.2 * cos(stroke) * wipe, -0.1, 1], [0, -1, -0.08]);
    p.grip('right', 'flat');
    p.right.set(-0.20 + 0.065 * sin(stroke) * wipe, counter + 0.024, 0.36 + (0.07 + 0.05 * cos(stroke)) * wipe);
    const smell = during(t, 6.9, 7.4, 8, 8.5);
    p.lean = 0.05 + 0.10 * pour + 0.22 * smell + 0.1 * wipe;
    p.cock = 0.1 * pour + 0.08 * smell;
    p.shift = -0.02 * wipe;
    if (wipe > 0.3) p.look.set(-0.15, 1.0, 0.5);
    else if (t > 12.2 || t < 0.5) p.look.set(-0.7, 1.35, 1.6);
    else p.look.set(...filter);
    // Water falls straight down, and only when the spout is over the filter.
    spot.set(...spout).applyQuaternion(kettle.quaternion).add(kettle.position);
    p.held(p.leftHand, spot.x, spot.y, spot.z, stream.position);
    const aimed = hypot(stream.position.x - filter[0], stream.position.z - filter[2]) < 0.06;
    hide(stream, pour > 0.9 && aimed);
    if (pour > 0.9 && aimed) stream.scale.y = max(0.02, stream.position.y - filter[1] + 0.02);
  });
  const stream = r.mover(staff.root);
  r.into(stream, () => r.rod(0xe5d3b8, [0, 0, 0], [0, -1, 0], 0.0045, { gloss: 0.8 }));
  const kettle = handle(r, staff, 'left', 0.3);
  r.into(kettle, () => {
    r.turn('pot', steel, -0.13, -0.13, 0, 0.09, 0.2, metal);
    r.rod(steel, [-0.2, -0.08, 0], [-0.27, 0.0, 0], 0.011, metal);
    r.rod(steel, [-0.27, 0.0, 0], [-0.325, 0.015, 0], 0.009, metal);
    r.add('arch', 0x2a2a30, -0.062, -0.02, 0, 0.066, 0.066, 0.12, enamel, 0, 0, -half);
  });
  // A folded cloth under the palm.
  r.into(staff.rightHand, () => {
    r.box(0xe9dcc0, 0.015, -0.005, 0.02, 0.012, 0.13, 0.16, plaster);
    r.box(0xb9573c, 0.0215, -0.005, 0.085, 0.002, 0.13, 0.008, plaster);
  });

  // A regular at the back table, warming both hands on a cup.
  const guest = cast(
    r,
    'regular',
    0.92,
    -2.76,
    half,
    (p, time) => {
      const t = time % 11;
      const sip = during(t, 3, 4.1, 5.4, 6.5);
      const drink = during(t, 4, 4.4, 5.2, 5.6);
      p.hip = 0.52;
      p.leftFoot.set(0.10, 0, 0.36);
      p.rightFoot.set(-0.07, 0, 0.27);
      const at = [0, mix(0.768, 1.095, sip), mix(0.37, 0.172, sip)];
      const back = 0.5 * drink;
      const lean = ([x, y, z]) => [x, y * cos(back) + z * sin(back), z * cos(back) - y * sin(back)];
      p.hug('right', at, lean(between([0.42, 0.1, 0.9], [0.8, 0.5, 0.35], sip)), lean(between([0.9, 0, -0.42], [0.45, 0, -0.9], sip)), 0.046);
      p.hug('left', at, lean(between([-0.42, 0.1, 0.9], [-0.8, 0.5, 0.35], sip)), lean(between([-0.9, 0, -0.42], [-0.45, 0, -0.9], sip)), 0.046);
      p.grip('right', 'cup');
      p.grip('left', 'cup');
      mug.position.copy(p.leftHand.position).add(p.rightHand.position).multiplyScalar(0.5);
      mug.position.z += 0.008;
      mug.rotation.x = -back;
      p.lean = 0.12 - 0.06 * sip;
      if (t > 7 && t < 9.6) p.look.set(-0.9, 1.05, 0.7);
      else p.look.set(0, 0.85 + 0.3 * sip, 0.9);
    },
    { seated: true },
  );
  const mug = r.mover(guest.root);
  r.into(mug, () => {
    r.turn('cup', 0xf1e2c6, 0, -0.037, 0, 0.046, 0.075, china);
    r.turn('cylinder', 0x4a2614, 0, 0.022, 0, 0.040, 0.004, { gloss: 0.7 });
  });
}

/* Barber: works round the chair in steps, combing up a lock and snipping along the comb. */
function barber(r) {
  r.at(1.28, 0, -1.5, -0.55, () => {
    cast(
      r,
      'client',
      0,
      0.02,
      0,
      (p, time) => {
        const t = time % 14;
        p.hip = 0.6;
        p.leftFoot.set(0.1, 0.12, 0.46);
        p.rightFoot.set(-0.1, 0.12, 0.46);
        // Holds still, eyes on the mirror or the ceiling.
        p.cock = 0.03 * sin(floor(time / 4.7) * 2.1);
        p.lean = 0.02;
        if (t < 5) p.look.set(0.1, 1.05, 1.4);
        else if (t < 9) p.look.set(-0.18, 1.2, 1.3);
        else p.look.set(0.15, 1.2, 1.3);
      },
      { seated: true },
    );
    const stops = [PI + 1.15, PI + 0.35, PI - 0.5, PI - 1.2, PI - 0.4, PI + 0.5];
    const away = 0.56;
    const staff = cast(r, 'barber', 0, 0, 0, (p, time) => {
      const each = 4.6;
      const n = floor(time / each);
      const t = time % each;
      const from = stops[n % stops.length];
      const to = stops[(n + 1) % stops.length];
      const angle = from + (to - from) * smooth((t - 3.3) / 1.2);
      const moving = during(t, 3.2, 3.5, 4.3, 4.6);
      p.root.position.set(sin(angle) * away, floorY, cos(angle) * away);
      p.root.rotation.y = angle + PI;
      // The comb slides up through the hair, and the scissors close just above it.
      const beat = (t % 1.65) / 1.65;
      const [rise, out] = track(beat, [[0, 0, 0], [0.3, 1, 0.012], [0.85, 1, 0.012], [1, 0, 0]]);
      const side = 0.03 * sin(n * 2.4 + floor(t / 1.65) * 1.7);
      const comb = [side, 1.245 + 0.075 * rise - 0.10 * moving, 0.472 - out - 0.14 * moving];
      p.aim('left', [-0.9, 0.05, 0.42], [-0.2, -0.75, 0.6]);
      p.grip('left', 'pinch');
      p.place('left', comb, [-0.036, 0.03, 0.115]);
      const cut = during(beat, 0.26, 0.4, 0.8, 0.94) * (1 - moving);
      const snip = cut > 0.6 ? abs(sin(time * 13)) : 0.25;
      p.aim('right', [0.88, 0.02, 0.46], [0.15, -0.8, 0.55]);
      p.grip('right', 'pinch', 'cup', 0.55 * snip);
      p.place('right', [comb[0] - 0.012 - 0.07 * (1 - cut), comb[1] + 0.022 + 0.05 * (1 - cut), comb[2] - 0.004 - 0.05 * (1 - cut)], [0.036, 0.026, 0.125]);
      blades[0].rotation.y = 0.03 + 0.24 * snip;
      blades[1].rotation.y = -0.03 - 0.24 * snip;
      p.lean = 0.10 + 0.04 * cut;
      p.cock = 0.10 * sin(n * 1.9) * (1 - moving);
      p.shift = 0.02 * sin(n * 2.4);
      p.look.set(side, 1.24, 0.5);
      if (t > 3 && t < 3.5) p.look.set(0, 1.45, 1.6);
    });
    const blades = [r.mover(staff.rightHand), r.mover(staff.rightHand)];
    for (const [i, blade] of blades.entries()) {
      const s = i ? -1 : 1;
      blade.position.set(0.036, 0.026, 0.075);
      r.into(blade, () => {
        r.box(steel, 0, s * 0.0015, 0.04, 0.009, 0.0025, 0.085, metal);
        r.rod(steel, [0, 0, 0], [-s * 0.012, 0, -0.035], 0.0032, metal);
        r.add('ring', 0x2a2a30, -s * 0.016, 0, -0.047, 0.0125, 0.0135, 0.03, enamel, half);
      });
    }
    // The teeth point the way the palm faces, down into the hair.
    r.into(staff.leftHand, () => {
      r.box(0x2a2024, -0.034, 0.03, 0.105, 0.010, 0.004, 0.165, enamel);
      for (let i = 0; i < 17; i++) r.box(0x2a2024, -0.047, 0.03, 0.055 + i * 0.0078, 0.018, 0.003, 0.0035, enamel);
    });
  });
}

/* Florist: waters one bucket, steps up to it, draws out a flower, smells it and puts it back. */
function florist(r) {
  const bucket = [0.5, -0.42];
  const blooms = 1.31;
  const rose = [0, 0.03, 0.50];
  const angle = Math.atan2(-0.97, 0.2);
  const staff = cast(r, 'florist', 1.2, -0.95, angle, (p, time) => {
    const t = time % 17;
    // He stands back to water, and comes closer for the flower.
    const near = during(t, 6.6, 7.9, 14.4, 15.8);
    const gap = mix(0.9, 0.71, near);
    p.root.position.x = bucket[0] - sin(angle) * gap;
    p.root.position.z = bucket[1] - cos(angle) * gap;
    const pour = during(t, 1.2, 1.9, 5.2, 5.7);
    const lift = during(t, 0.2, 1.4, 5.5, 6.7);
    const over = p.from(bucket[0], blooms + 0.10, bucket[1]).toArray();
    const tip = 0.36 * pour;
    p.wield('right', [0, cos(tip), sin(tip)], [1, 0, 0], 0.3);
    p.grip('right', 'wrap');
    p.place('right', [over[0] + 0.035 * sin(time * 1.7) * pour, over[1], over[2] + 0.03 * cos(time * 1.7) * pour], rose, can);
    p.right.set(...between([-0.25, 1.0, 0.24], p.right.toArray(), lift));

    // One flower: out of the bucket, up to the nose, and back where it was.
    const stem = p.from(bucket[0] + cos(angle) * 0.1 - sin(angle) * 0.02, blooms - 0.015, bucket[1] - sin(angle) * 0.1 - cos(angle) * 0.02).toArray();
    const held = t > 9.0 && t < 13.9;
    const reach = during(t, 7.6, 8.7, 14.1, 15);
    const raise = during(t, 9.2, 10.4, 12.6, 13.7);
    const nose = [0.035, 1.335, 0.235];
    p.aim('left', between([0.05, -0.95, 0.35], between([-0.4, -0.1, 0.9], [-0.75, 0.45, 0.45], raise), reach), between([-1, 0, 0], between([-0.85, -0.1, -0.4], [-0.5, 0, -0.85], raise), reach));
    p.grip('left', 'relax', 'pinch', during(t, 8.7, 9, 14, 14.2));
    p.place('left', between(stem, nose, raise), [-0.036, 0.032, 0.036]);
    p.left.set(...between([0.215, 0.705, 0.05], p.left.toArray(), reach));
    p.left.y += 0.05 * sin(PI * raise);
    const tilt = 0.12 + 0.3 * raise;
    flower.update(time, held, [stem[0], stem[1], stem[2]], [-0.12, 0, 0]);
    flower.tilt.copy(turn.copy(p.leftHand.quaternion).invert()).multiply(turn.setFromEuler(tipped.set(-tilt, 0, 0)));

    const smell = during(t, 10.3, 10.9, 12.2, 12.8);
    p.lean = 0.05 + 0.10 * pour + 0.10 * reach * (1 - raise) + 0.05 * smell;
    p.cock = 0.10 * smell;
    if (smell > 0.3) p.look.set(0.03, 1.25, 0.5);
    else if (reach > 0.3) p.look.copy(p.left);
    else if (lift > 0.3) p.look.set(over[0], 1.0, over[2]);
    else p.look.set(0.5, 1.4, 1.4);

    // Water leaves the rose only while it is over the flowers, and stops on them.
    spot.set(...rose).applyQuaternion(can.quaternion).add(can.position);
    p.held(p.rightHand, spot.x, spot.y, spot.z, from);
    const aimed = hypot(from.x - over[0], from.z - over[2]) < 0.085;
    const land = (blooms - 0.05 - floorY) / p.root.scale.x;
    drops.forEach((drop, i) => {
      const fall = (time * 2.3 + i / drops.length) % 1;
      const y = from.y - 0.012 - fall * 0.03 - fall * fall * 0.2;
      const shown = pour > 0.85 && aimed && y > land;
      hide(drop, shown);
      if (shown) drop.position.set(from.x + sin(i * 2.4) * (0.022 + 0.02 * fall), y, from.z + cos(i * 2.4) * 0.018 + fall * 0.03);
    });
  });
  const from = new V();
  const drops = Array.from({ length: 22 }, () => r.mover(staff.root));
  for (const drop of drops) r.into(drop, () => r.add('bead', 0xcfe9f2, 0, 0, 0, 0.0035, 0.012, 0.0035, { gloss: 0.9 }));
  const flower = new Prop(
    r,
    staff,
    'left',
    () => {
      r.rod(0x4f7a3a, [0, -0.17, 0], [0, 0.10, 0], 0.0042);
      r.add('leaf', 0x5b8344, 0.012, 0.045, 0, 0.022, 0.03, 0.022, plain, 0.4, 0.8);
      r.add('bloom', 0xf2b43c, 0, 0.108, 0, 0.05, 0.05, 0.05, { kind: 8, gloss: 0.08 }, 0.35);
    },
    { at: [-0.036, 0.032, 0.036] },
  );
  const can = handle(r, staff, 'right', 0.3);
  r.into(can, () => {
    const copper = 0xb06a35;
    r.turn('cylinder', copper, 0, -0.115, 0.145, 0.082, 0.155, metal);
    r.turn('cylinder', 0x7d4a26, 0, 0.0395, 0.145, 0.071, 0.003, metal);
    r.add('arch', copper, 0, -0.02, 0.066, 0.056, 0.066, 0.12, metal, 0, half, -half);
    r.rod(copper, [0, -0.085, 0.215], [0, 0.022, 0.46], 0.012, metal);
    r.rod(copper, [0, 0.025, 0.215], [0, 0.012, 0.40], 0.005, metal);
    r.turn('cone', copper, 0, 0.035, 0.505, 0.038, -0.055, metal, 1.2);
  });
}

/* Ramen: noodles turned in the broth, lifted once to loosen them, then a pinch of spring onion. */
function ramen(r) {
  const ledge = floorY + 1.13;
  const step = 0.17;
  const bowlZ = -1.36;
  r.turn('bowl', 0x27374f, -1.42, ledge, bowlZ, 0.16, 0.13, china);
  r.turn('cylinder', 0xc98336, -1.42, ledge + 0.098, bowlZ, 0.141, 0.008, { gloss: 0.8 });
  // A nest of noodles in the broth, half an egg and a sheet of nori.
  for (let i = 0; i < 9; i++) {
    const curl = 0.034 + 0.011 * (i % 4);
    const [x, z] = [-1.415 + 0.042 * cos(i * 2.4), bowlZ - 0.012 + 0.036 * sin(i * 2.4)];
    const point = (k) => {
      const a = i * 1.3 + k * 0.62;
      return [x + cos(a) * curl, ledge + 0.107 + 0.0012 * i + 0.002 * sin(k * 2 + i), z + sin(a) * curl * 0.8];
    };
    for (let k = 0; k < 7; k++) r.rod(i % 2 ? 0xf3d387 : 0xe9c573, point(k), point(k + 1), 0.0042);
  }
  r.ball(0xfbf0d8, -1.50, ledge + 0.108, bowlZ + 0.055, 0.03, 0.014, 0.024, china);
  r.ball(0xf09a2b, -1.50, ledge + 0.118, bowlZ + 0.055, 0.015, 0.008, 0.013, china);
  r.box(0x20352a, -1.42, ledge + 0.135, bowlZ + 0.125, 0.085, 0.09, 0.005, plain, 0.25);
  // Spring onions within reach of the left hand.
  r.turn('bowl', 0xe9dcc4, -1.13, ledge, bowlZ, 0.062, 0.045, china);
  for (let i = 0; i < 16; i++) r.add('bead', i % 3 ? 0x86b45a : 0xdfe8b8, -1.13 + cos(i * 2.4) * 0.011 * (i % 4), ledge + 0.034 + 0.002 * (i % 4), bowlZ + sin(i * 2.4) * 0.011 * (i % 4), 0.009, 0.006, 0.009);
  r.steam(-1.42, ledge + 0.15, bowlZ, 0.34);
  r.steam(-1.45, floorY + 1.35, -2.68, 0.45);
  const broth = ledge + 0.106;
  const strands = r.mover();
  r.into(strands, () => {
    for (let i = 0; i < 20; i++) {
      const a = i * 2.4;
      const point = (h) => {
        const wide = 0.008 + 0.022 * (1 - h) ** 1.5;
        return [cos(a) * wide + 0.004 * sin(h * 9 + i), h, sin(a) * wide * 0.8 + 0.004 * cos(h * 8 + i * 2)];
      };
      for (let k = 0; k < 4; k++) r.rod(i % 3 ? 0xf3d387 : 0xe6c06c, point(k / 4), point((k + 1) / 4), 0.0034);
    }
  });
  // The fold where they hang over the chopsticks.
  const fold = r.mover();
  r.into(fold, () => {
    for (let i = 0; i < 6; i++) r.add('arch', i % 2 ? 0xf3d387 : 0xe6c06c, 0.012 * (i - 2.5) * 0.5, 0, 0.005 * (i % 3), 0.012, 0.011, 0.05, plain, 0, half + (i - 2.5) * 0.12);
  });
  const swing = { at: 0, speed: 0, x: 0 };
  const tip = new V();
  const chef = cast(
    r,
    'chef',
    -1.42,
    -1.80,
    0,
    (p, time) => {
      const t = time % 15;
      const scale = p.root.scale.x;
      const pass = (ledge - floorY - step) / scale;
      const center = (bowlZ + 1.80) / scale;
      const surface = pass + 0.112;
      const stir = during(t, 0.2, 0.7, 3.6, 4.0);
      const [height, aside] = track(t, [
        [0, 0.012, 0],
        [3.9, 0.012, 0],
        [5.2, 0.235, 0],
        [6.2, 0.225, 0],
        [7.6, 0.012, 0],
        [8.1, 0.012, 0],
        [8.8, 0.07, 1],
        [13.6, 0.07, 1],
        [14.4, 0.05, 0],
        [15, 0.012, 0],
      ]);
      const shake = during(t, 5.3, 5.4, 5.8, 6.0);
      // Laying them down, the noodles are folded over in a small half circle.
      const lay = during(t, 6.2, 6.9, 7.2, 7.8);
      const goal = [
        0.052 * cos(time * 3.1) * stir + 0.035 * sin(t * 4) * lay - 0.20 * aside,
        surface + height + 0.012 * sin(time * 16) * shake,
        center + 0.045 * sin(time * 3.1) * stir - 0.02 * aside,
      ];
      p.aim('right', [0.3, -0.32 - 0.08 * stir, 0.85], [0.8, -0.6, -0.1]);
      p.grip('right', 'pinch');
      p.place('right', goal, sticksTip);
      p.quick = 1 + shake * 1.2;

      // The left hand steadies the bowl, then goes to the spring onions and back.
      const rim = [0.158, pass + 0.112, center - 0.05];
      const dish = p.from(-1.13, ledge + 0.045, bowlZ).toArray();
      const above = [-0.01, surface + 0.16, center + 0.035];
      const off = during(t, 8.3, 9.0, 12.5, 13.3);
      const carry = smooth((t - 9.7) / 0.8);
      const rub = during(t, 10.6, 10.8, 12.0, 12.3);
      const dropping = [above[0] + 0.05 * cos(time * 2.3) * rub, above[1], above[2] + 0.04 * sin(time * 2.3) * rub];
      p.aim('left', between([-0.35, 0.0, 0.93], [-0.35, -0.45, 0.8], off), between([-0.9, 0.1, -0.35], [-0.45, -0.75, -0.45], off));
      p.grip('left', 'edge', 'pinch', during(t, 9.1, 9.5, 12.5, 13));
      p.place('left', rim, [-0.012, 0.0, 0.035]);
      const steady = p.left.toArray();
      p.place('left', between(dish, dropping, carry), [-0.036, 0.032, 0.040]);
      const seasoning = p.left.toArray();
      seasoning[1] += 0.06 * sin(PI * carry) + 0.004 * sin(time * 22) * rub;
      p.left.set(...between(steady, seasoning, off));
      p.left.y += 0.05 * sin(PI * off);
      p.held(p.leftHand, -0.036, 0.032, 0.04, spot);
      season(time, spot, surface, rub > 0.7);

      const up = smooth(height / 0.2) * (1 - aside);
      p.lean = 0.13 - 0.08 * up;
      p.look.set(0, surface + 0.12 * up, center);
      if (off > 0.4 && carry < 0.3) p.look.set(...dish);
      if (t > 13 && t < 14.4) p.look.set(0.7, 1.35, 1.5);

      p.held(p.rightHand, ...sticksTip, tip);
      tip.multiplyScalar(scale).add(p.root.position);
      const dt = 1 / 30;
      swing.speed += (-(tip.x - swing.x) * 260 - swing.at * 60 - swing.speed * 3.2) * dt;
      swing.x = tip.x;
      swing.at = max(-0.3, min(0.3, swing.at + swing.speed * dt));
      const long = tip.y - broth;
      const shown = long > 0.022 && aside < 0.02 && t > 3.8 && t < 8.2;
      hide(strands, shown);
      hide(fold, shown);
      if (!shown) return;
      strands.position.set(tip.x, broth, tip.z);
      strands.scale.y = long;
      strands.rotation.z = swing.at * 0.4;
      fold.position.copy(tip);
    },
    { lift: step },
  );
  chopsticks(r, chef, 0x9c5a30);
  const season = pinchOf(r, chef.root, [0x86b45a, 0xa9c878, 0xdfe8b8]);

  // The second cook: slices spring onions, sweeps them into a bowl and reaches for more.
  const board = [0.52, -1.36];
  r.box(0xd9ad72, board[0], ledge + 0.0125, board[1], 0.42, 0.025, 0.25, wood);
  r.turn('bowl', 0x9fb3a6, 0.215, ledge, board[1], 0.068, 0.05, china);
  for (let i = 0; i < 18; i++) r.add('bead', i % 3 ? 0x86b45a : 0xdfe8b8, 0.215 + cos(i * 2.4) * 0.012 * (i % 4), ledge + 0.038 + 0.002 * (i % 4), board[1] + sin(i * 2.4) * 0.012 * (i % 4), 0.009, 0.006, 0.009);
  r.box(0x8b5a34, 0.93, ledge + 0.006, board[1], 0.24, 0.012, 0.15, woodTray);
  for (let i = 0; i < 9; i++) {
    const y = ledge + 0.022 + 0.018 * floor(i / 5);
    const z = board[1] - 0.044 + (i % 5) * 0.021 + 0.01 * floor(i / 5);
    r.rod(0x73a04e, [0.83, y, z], [1.01, y, z], 0.0095);
    r.rod(0xe8ecc9, [1.01, y, z], [1.04, y, z], 0.0098);
  }
  const full = 0.24;
  const cook = cast(
    r,
    'cook',
    board[0] + 0.1,
    -1.83,
    0,
    (p, time) => {
      const t = time % 13;
      const scale = p.root.scale.x;
      const pass = (ledge - floorY - step) / scale;
      const wood = pass + 0.025 / scale;
      const center = (board[1] + 1.83) / scale;
      const bowl = p.from(0.215, ledge + 0.03, board[1]).toArray();
      const stack = p.from(0.93, ledge + 0.045, board[1]).toArray();
      // Three runs of cuts, with a breath between them.
      const run = during(t, 0.3, 0.4, 1.9, 2.0) + during(t, 2.5, 2.6, 4.0, 4.1) + during(t, 4.5, 4.6, 6.0, 6.1);
      const done = (smooth((t - 0.3) / 1.7) + smooth((t - 2.5) / 1.6) + smooth((t - 4.5) / 1.6)) / 3;
      const mid = p.from(board[0], 0, 0).x;
      const cutAt = mid + mix(-0.085, 0.085, done);
      const chop = 0.5 + 0.5 * cos(time * 21);
      const sweep = smooth((t - 6.7) / 1.1);
      const back = smooth((t - 8.3) / 0.8);
      const turned = during(t, 6.2, 6.6, 7.9, 8.5);
      // The tip stays on the board and the heel of the knife rises and falls.
      const rock = 0.05 + 0.20 * chop * run + 0.10 * (1 - run) * (1 - turned);
      p.wield('right', [0.22, -sin(rock), 1], [1, 0, -0.22], 0.85);
      p.grip('right', 'wrap');
      const blade = turned > 0 ? mix(mix(cutAt, mid + 0.10, turned), mid - 0.17, sweep) : cutAt;
      p.place('right', [mix(blade, mid - 0.12, back) + 0.011, wood + 0.002 + 0.028 * sin(PI * smooth((t - 6.1) / 0.6)), center + 0.05], [0, -0.041, 0.185], knife);
      p.quick = 1 + 2.4 * run;

      // The left hand feeds the stalks, knuckles against the blade.
      const fetch = during(t, 7.6, 8.6, 9.9, 10.6);
      const bring = smooth((t - 9.1) / 0.8);
      const rest = [mid + 0.17, wood + 0.02, center];
      const feed = [cutAt + 0.048, wood + 0.021, center];
      const away = smooth((t - 6.1) / 0.5) * (1 - smooth((t - 10.6) / 0.6));
      let left = between(feed, rest, away);
      left = between(left, between(stack, [mid + 0.10, wood + 0.02, center], bring), fetch);
      left[1] += 0.05 * sin(PI * smooth((t - 7.6) / 1)) + 0.05 * sin(PI * bring);
      p.aim('left', between([-0.62, -0.42, 0.66], [0.25, -0.35, 0.85], fetch), between([-0.38, -0.88, -0.22], [-0.2, -0.9, -0.4], fetch));
      p.grip('left', 'claw', 'pinch', during(t, 8.7, 9.0, 9.8, 10.0) * 0.6);
      p.place('left', left, [-0.050, 0.004, 0.050]);

      // What is left of the stalks, or the new ones on their way over.
      const long = t < 8.95 ? mix(full, 0.05, done) : full;
      const swept = min(mid + 0.19, blade + 0.03);
      hide(stalks, t < 7.75 || t > 8.95);
      if (t < 7.75 || t > 8.95) stalks.scale.x = long;
      if (t > 8.95 && t < 9.95) stalks.position.set(p.leftHand.position.x + 0.10, max(wood + 0.010, p.leftHand.position.y - 0.052), center);
      else stalks.position.set(sweep > 0 && t < 8.9 ? min(cutAt + 0.05, swept + 0.05) : cutAt + long, wood + 0.010, center);
      if (t > 9.95 || t < 0.3) stalks.position.x = mid - 0.085 + full;
      slices.forEach((slice, i) => {
        const x = mid + mix(-0.085, 0.085, (i + 0.5) / slices.length);
        const shown = cutAt > x && t < 8.1;
        hide(slice, shown);
        if (!shown) return;
        const own = x - 0.018 - 0.016 * (i % 3);
        const pushed = turned > 0.5 ? min(own, blade - 0.012 - 0.008 * (i % 4)) : own;
        const fall = smooth((t - 7.65) / 0.35);
        slice.position.set(
          mix(pushed, bowl[0] + 0.02 * sin(i * 2), fall),
          mix(wood + 0.007 + 0.006 * (i % 2), bowl[1] + 0.012, fall) + 0.03 * sin(PI * fall),
          center - 0.03 + 0.012 * ((i * 5) % 6),
        );
      });
      p.lean = 0.14;
      if (t > 10.9 && t < 12.6) p.look.set(-0.8, 1.35, 1.3);
      else if (fetch > 0.4 && bring < 0.5) p.look.set(...stack);
      else if (turned > 0.5) p.look.set(mid - 0.15, wood, center);
      else p.look.set(cutAt, wood, center);
    },
    { lift: step },
  );
  const stalks = r.mover(cook.root);
  r.into(stalks, () => {
    for (let i = 0; i < 4; i++) {
      const y = i === 3 ? 0.015 : 0;
      const z = i === 3 ? 0 : (i - 1) * 0.02;
      r.rod(0x73a04e, [-1, y, z], [-0.12, y, z], 0.0095);
      r.rod(0xe8ecc9, [-0.12, y, z], [0, y, z], 0.0098);
    }
  });
  const slices = Array.from({ length: 18 }, (_, i) => {
    const node = r.mover(cook.root);
    r.into(node, () => r.turn('cylinder', i % 3 ? 0x86b45a : 0xcfe0a0, 0, 0, 0, 0.0095, 0.006, plain, i % 2 ? 0.5 : 0, 0, i % 3 ? 0.3 : 0));
    return node;
  });
  const knife = tool(r, cook, 'right', 0.85);
  r.into(knife, () => {
    r.rod(0x4a2a1e, [0, 0, -0.062], [0, 0, 0.056], 0.0115);
    r.add('cylinder', 0xb9a27a, 0, 0, 0.054, 0.0125, 0.008, 0.0125, metal, half);
    r.box(steel, 0, -0.016, 0.148, 0.0032, 0.05, 0.172, metal);
  });

  // A customer who came hungry.
  const guest = cast(
    r,
    'slurper',
    -0.533,
    -0.40,
    PI,
    (p, time) => {
      const t = time % 11;
      p.hip = 0.91;
      p.leftFoot.set(0.13, 0.36, 0.2);
      p.rightFoot.set(-0.13, 0.36, 0.23);
      const bowl = p.from(-0.533, floorY + 1.048, -0.86).toArray();
      const broth = bowl[1] + 0.10;
      // Down into the bowl, up to the mouth, and the noodles disappear.
      const bite = during(t, 1.2, 2.3, 3.6, 4.4) + during(t, 5.6, 6.7, 8.0, 8.8);
      const eaten = max(smooth((t - 2.3) / 1.2) * (t < 5 ? 1 : 0), smooth((t - 6.7) / 1.2));
      const mouth = [0, 1.43, 0.215];
      const dip = [0.02 * sin(time * 2.4), broth - 0.01, bowl[2]];
      p.aim('right', between([0.42, -0.45, 0.72], [0.8, 0.5, 0.05], bite), between([0.72, -0.6, -0.1], [0.05, 0, -1], bite));
      p.grip('right', 'pinch');
      p.place('right', between(dip, mouth, bite), sticksTip);
      p.aim('left', [-0.4, -0.1, 0.9], [-0.9, 0.15, -0.35]);
      p.grip('left', 'edge');
      p.place('left', [0.128, bowl[1] + 0.09, bowl[2] - 0.04], [-0.012, 0, 0.035]);
      p.lean = 0.20 + 0.14 * bite;
      p.look.set(0, 1.12 + 0.1 * bite, 0.5);
      if (t > 9.2 && t < 10.8) p.look.set(0.9, 1.45, 1.3);
      p.held(p.rightHand, ...sticksTip, spot);
      const hang = min(0.17, spot.y - broth + 0.03) * (1 - eaten);
      const shown = bite > 0.02 && hang > 0.012;
      hide(noodles, shown);
      if (shown) {
        noodles.position.copy(spot);
        noodles.scale.y = hang;
      }
    },
    { seated: true },
  );
  chopsticks(r, guest, 0x8b3a25);
  const noodles = r.mover(guest.root);
  r.into(noodles, () => {
    for (let i = 0; i < 9; i++) {
      const x = 0.010 * cos(i * 2.4);
      const z = 0.010 * sin(i * 2.4);
      r.rod(0xf3d387, [x * 0.5, 0.02, z * 0.5], [x, -0.5, z], 0.0034);
      r.rod(0xe6c06c, [x, -0.5, z], [x * 1.4, -0.8 - 0.05 * (i % 5), z * 1.4], 0.0034);
    }
  });
}
const woodTray = { kind: 1, gloss: 0.2 };

/* Espresso: steams the milk, pours a leaf, shows it to the window and drinks it herself. */
function espresso(r) {
  const lip = [0.118, 0.046, 0];
  const body = [0.062, 0.03, 0];
  const staff = cast(r, 'espresso', 0.53, -1.22, 0, (p, time) => {
    const t = time % 16;
    const counter = (0.948 - 0.0) / p.root.scale.x;
    const wand = p.from(0.21, 1.178 + 0.135, -0.64).toArray();
    const pour = during(t, 5.1, 5.7, 8.6, 9.0);
    const art = during(t, 7.0, 7.3, 8.3, 8.6);
    const steam = 1 - during(t, 3.6, 4.7, 14.4, 15.6);
    const down = during(t, 9.0, 9.9, 14.2, 15);
    const drink = during(t, 11.4, 12.1, 13.0, 13.6);
    const [cx, cy, cz] = track(t, [
      [0, 0.17, counter + 0.036, 0.40],
      [3.7, 0.17, counter + 0.036, 0.40],
      [4.8, 0.055, 1.10, 0.34],
      [8.9, 0.055, 1.10, 0.34],
      [9.8, 0.08, 1.24, 0.42],
      [10.7, 0.08, 1.24, 0.42],
      [11.6, 0.0, 1.385, 0.172],
      [13.2, 0.0, 1.385, 0.172],
      [14.6, 0.17, counter + 0.036, 0.40],
      [16, 0.17, counter + 0.036, 0.40],
    ]);
    const back = -0.12 * pour;
    const tilt = 0.55 * drink;
    const raised = during(t, 10.7, 11.6, 13.2, 14.2);
    const lean = ([x, y, z]) => [x, y * cos(tilt) + z * sin(tilt), z * cos(tilt) - y * sin(tilt)];
    p.hug('left', [cx, cy, cz], lean(between([-0.45, 0.05, 0.9], [-0.8, 0.45, 0.4], raised)), lean(between([-0.9, 0, -0.45], [-0.45, 0, -0.9], raised)), 0.045);
    p.grip('left', 'cup');
    // The cup sits in the hand wherever the hand has got to.
    p.held(p.leftHand, -0.0365, 0, 0.012, cup.position);
    cup.rotation.set(-tilt, 0, back);

    const tip = 0.95 * pour;
    p.wield('right', [sin(tip), cos(tip), 0.05], [1, 0, 0.2], 0.3);
    p.grip('right', 'wrap');
    p.place('right', [cx - 0.006 + 0.014 * sin(time * 15) * art, cy + 0.075 - 0.02 * art, cz + 0.014 * (1 - 2 * smooth((t - 7) / 1.6)) * pour], lip, jug);
    const pouring = p.right.toArray();
    // The end of the steam wand stays in the milk.
    p.place('right', [wand[0], wand[1] - 0.012 + 0.01 * sin(time * 1.9), wand[2]], [0.062, 0.02, 0], jug);
    const steaming = p.right.toArray();
    const parked = [-0.23, counter + 0.068, 0.40];
    p.right.set(...between(between(pouring, steaming, steam), parked, down * (1 - steam)));
    p.quick = 1 + 0.8 * art;
    p.lean = 0.07 + 0.05 * pour + 0.14 * steam;
    p.shift = -0.05 * steam;
    p.cock = 0.10 * art - 0.06 * drink;
    if (steam > 0.5) p.look.set(wand[0], wand[1], wand[2]);
    else if (t > 9.4 && t < 11) p.look.set(0.1, 1.42, 1.9);
    else if (drink > 0.4) p.look.set(0, 1.35, 0.9);
    else p.look.set(cx, cy, cz);

    spot.set(...lip).applyQuaternion(jug.quaternion).add(jug.position);
    p.held(p.rightHand, spot.x, spot.y, spot.z, milk.position);
    const aimed = hypot(milk.position.x - cup.position.x, milk.position.z - cup.position.z) < 0.042;
    const falls = pour > 0.85 && aimed;
    hide(milk, falls);
    if (falls) milk.scale.y = max(0.01, milk.position.y - cup.position.y - 0.02);
    const leafy = t > 7.4 && t < 12.4;
    hide(leaf, leafy);
    if (leafy) leaf.scale.setScalar(smooth((t - 7.4) / 1.1));
  });
  const milk = r.mover(staff.root);
  r.into(milk, () => r.rod(0xfff4e2, [0, 0, 0], [0, -1, 0], 0.0042));
  const cup = r.mover(staff.root);
  r.into(cup, () => {
    r.turn('cup', 0xf4e8d2, 0, -0.036, 0, 0.05, 0.066, china);
    r.turn('cylinder', 0xb87b48, 0, 0.016, 0, 0.0425, 0.005, { gloss: 0.5 });
  });
  const leaf = r.mover(cup);
  r.into(leaf, () => {
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) r.add('ball', 0xfff4e2, s * (0.0125 - i * 0.0025), 0.0212, 0.014 - i * 0.010, 0.0105 - i * 0.0018, 0.0016, 0.0045, plain, 0, -s * 0.6);
  });
  const jug = handle(r, staff, 'right', 0.3);
  r.into(jug, () => {
    r.turn('bucket', steel, body[0], -0.066, 0, 0.044, 0.115, metal);
    r.turn('cylinder', 0xfff4e2, body[0], 0.022, 0, 0.038, 0.004);
    r.rod(steel, [0.096, 0.032, 0], [0.118, 0.048, 0], 0.011, metal);
    r.add('arch', steel, 0.016, -0.008, 0, 0.034, 0.022, 0.12, metal, 0, 0, half);
  });

  // The waiter's tray stays level while everything under it moves. His other hand has the cloth.
  const level = { x: 0, vx: 0 };
  const waiter = cast(r, 'waiter', 1, -2.2, half, (p, time) => {
    const t = time % 14;
    const go = smooth(t / 2.2) - smooth((t - 7.6) / 2.2);
    p.root.position.x = 1.40 + 0.26 * go;
    // Faces the way he walks, then the table, then the window.
    p.root.rotation.y = track(t, [[0, half], [1.8, half], [2.6, 0], [6.6, 0], [7.6, -half], [9.6, -half], [10.4, 0], [13, 0], [14, half]])[0];
    const wipe = during(t, 2.9, 3.8, 6.0, 6.8);
    p.aim('right', [-0.55, 0.05, 0.8], [0, 1, 0]);
    p.grip('right', 'open');
    p.right.set(-0.27, 1.10 + 0.08 * wipe, 0.34 - 0.06 * wipe);
    const table = 0.752 / p.root.scale.x;
    const round = time * 4.4;
    p.aim('left', between([-0.95, 0.05, 0.3], [-0.1, -0.35, 0.95], wipe), between([0, 0.1, -1], [0, -1, -0.3], wipe));
    p.grip('left', 'cup', 'flat', wipe);
    p.left.set(...between([0.03, 0.99, 0.235], [0.10 + 0.07 * cos(round), table + 0.026, 0.48 + 0.04 * sin(round)], wipe));
    const nod = during(t, 10.8, 11.2, 11.8, 12.3);
    p.lean = 0.02 + 0.50 * wipe + 0.22 * nod;
    p.hip = 0.846 - 0.05 * wipe;
    if (wipe > 0.2) p.look.set(0.05, 0.7, 0.55);
    else if (t > 10.2) p.look.set(0.1, 1.42, 2);
    else p.look.set(0, 1.35, 1.5);
    spot.copy(p.rightHand.position);
    level.vx += ((spot.x - level.x) * 60 - level.vx * 9) / 30;
    level.x += level.vx / 30;
    tray.position.copy(spot);
    tray.position.y += 0.004;
    tray.rotation.z = max(-0.12, min(0.12, (level.x - spot.x) * 1.5));
  });
  const tray = r.mover(waiter.root);
  r.into(tray, () => {
    r.turn('plate', 0x8d5631, 0, 0, 0, 0.17, 0.02, enamel);
    r.turn('cup', 0xf4e8d2, 0.07, 0.016, 0.04, 0.045, 0.062, china);
    r.turn('cup', 0xf4e8d2, -0.07, 0.016, -0.01, 0.045, 0.062, china);
    r.turn('bottle', 0x35573f, 0.0, 0.016, -0.08, 0.032, 0.18, { gloss: 0.9 });
  });
  r.into(waiter.leftHand, () => {
    r.box(0xf6f0e2, -0.013, 0, 0.018, 0.011, 0.11, 0.13, plaster);
    r.box(0xb0483a, -0.0192, 0.045, 0.018, 0.0016, 0.006, 0.13, plaster);
  });
}

/* Books: flicks the dust off the covers, lays the duster down, and gets caught by a page. */
function books(r) {
  const home = -1.0;
  const staff = cast(r, 'bookseller', home, -1.02, 0.05, (p, time) => {
    const t = time % 18;
    const scale = p.root.scale.x;
    const walk = track(t, [[0, 0], [2.4, 0], [4.0, -0.36], [5.8, -0.36], [7.4, 0], [18, 0]])[0];
    p.root.position.x = home + walk;
    const table = (0.915 - floorY) / scale;
    const dust = during(t, 0.6, 1.4, 7.2, 7.9);
    // Flicks come in threes, with a pause to look.
    const beat = (time % 1.9) / 1.9;
    const flick = beat < 0.72 ? sin((beat / 0.72) * PI * 6) : 0;
    const laid = [-0.23, table + 0.012, 0.44];
    const held = t < 8.55 || t > 17.35;
    p.wield('right', between([0.75, -0.12, 0.65], [0.3 + 0.35 * flick, -0.25, 1], dust), between([0.6, -0.55, -0.6], [1, -0.1, -0.25], dust), 1.1);
    p.grip('right', 'wrap');
    const touch = p.from(p.root.position.x - 0.16 + 0.09 * flick, 0, -0.50).toArray();
    p.place('right', [touch[0], 1.145 + 0.02 * abs(flick), touch[2]], [0, 0, 0.25], brush);
    p.right.set(...between(laid, p.right.toArray(), dust));
    p.quick = 1 + 0.8 * dust;

    // The book opens when both hands are free, and shuts before she starts again.
    const read = during(t, 8.9, 10.0, 16.0, 17.0);
    const open = during(t, 9.6, 10.6, 15.6, 16.4);
    const leaf = t > 12 && t < 13.4 ? smooth((t - 12) / 1.3) : 0;
    book.pose(between([0.16, 1.02, 0.25], [0.01, 1.10, 0.30], read), [mix(0.15, 0.62, read), mix(-0.5, 0, read), 0], open, leaf);
    book.hold('left', -0.035);
    if (read > 0) {
      const tool = p.right.toArray();
      const turned = [p.rightTurn.x, p.rightTurn.y, p.rightTurn.z];
      const paging = during(t, 11.5, 12, 13.3, 13.8);
      book.hold('right', -0.035);
      if (paging > 0) {
        const steady = p.right.toArray();
        const page = book.corner(leaf).toArray();
        p.grip('right', 'edge', 'pinch', paging);
        p.right.set(...between(steady, p.place('right', page, [0.036, 0.032, 0.036]).toArray(), paging));
      }
      p.right.set(...between(tool, p.right.toArray(), read));
      if (read < 0.5) p.rightTurn.set(...turned);
    }
    brush.visible = held;
    duster.update(time, held, [-0.23, table + 0.018, 0.44], [0, 0.86, 0]);
    p.lean = 0.12 + 0.10 * dust + 0.18 * max(during(t, 7.6, 8.2, 8.8, 9.4), smooth((t - 16.6) / 0.6), 1 - smooth((t - 0.6) / 0.8));
    p.cock = 0.08 * read;
    const smile = t > 13.9 && t < 15.2;
    if (smile) p.look.set(0.4, 1.35, 1.8);
    else if (read > 0.4) p.look.set(0.02, 1.08, 0.3);
    else p.look.set(-0.14 + 0.1 * flick, 1.02, 0.6);
  });
  const book = new Book(r, staff, { color: 0x2f5b66, crop: [785, 688, 72, 72] });
  // The empty handle tells the hand where the feathers are.
  const brush = tool(r, staff, 'right', 1.1);
  const duster = new Prop(
    r,
    staff,
    'right',
    () => {
      r.rod(0x6b3b22, [0, 0, -0.06], [0, 0, 0.19], 0.0085);
      r.add('cylinder', 0xc79a4b, 0, 0, 0.175, 0.0105, 0.018, 0.0105, metal, half);
      // Ruffled feathers, dark at the root and pale at the tip.
      const feather = { kind: 8, gloss: 0.05 };
      [0xb5743c, 0xd9a05a, 0xecc68c, 0xf4dcb0, 0xf7e6c6].forEach((color, i) => {
        const wide = [0.036, 0.050, 0.056, 0.052, 0.040][i];
        r.add('bloom', color, 0, 0, 0.19 + i * 0.024, wide, 0.055, wide, feather, half, 0, i * 1.1);
      });
    },
    { at: [0.006, 0, 0], tilt: [1.1 - half, 0, 0] },
  );
  r.rightWall(() =>
    r.at(2.55, 0, 0.56, 0.35, () => {
      const reader = cast(
        r,
        'reader',
        0,
        0,
        0,
        (p, time) => {
          const t = time % 8.5;
          p.hip = 0.5;
          p.leftFoot.set(0.13, 0, 0.42);
          p.rightFoot.set(-0.1, 0.02 + 0.02 * max(0, sin(time * 5)) * (t > 4 && t < 6 ? 1 : 0), 0.36);
          // The pages face him, and he turns them from right to left.
          const leaf = smooth((t - 1.2) / 1.2);
          const paging = during(t, 0.5, 1.1, 2.3, 2.9);
          novel.pose([0, 0.885 + 0.004 * sin(time * 1.2), 0.315], [0.72, 0, 0], 1, t < 3 ? leaf : 0);
          novel.hold('left', -0.04);
          novel.hold('right', -0.04);
          if (paging > 0) {
            const steady = p.right.toArray();
            const page = novel.corner(leaf).toArray();
            p.aim('right', [0.55, 0.15, 0.8], [0.35, -0.8, -0.45]);
            p.grip('right', 'edge', 'pinch', paging);
            p.right.set(...between(steady, p.place('right', page, [0.036, 0.032, 0.036]).toArray(), paging));
          }
          p.lean = 0.02;
          p.cock = 0.05 * sin(time * 0.3);
          // Reads along the lines, and laughs at one.
          const line = (time * 0.6) % 1;
          p.look.set(0.07 - 0.14 * line, 0.93 - 0.02 * floor((time * 0.6) % 4), 0.33);
          if (time % 25.5 > 22.5) p.look.set(0.6, 1.15, 1.2);
        },
        { seated: true },
      );
      const novel = new Book(r, reader, { w: 0.15, h: 0.215, color: 0x8e3a2c, crop: [949, 688, 70, 72] });
    }),
  );
}

/* Bakery: a tray carried along the counter, held up to the nose and set down with care. */
function bakery(r) {
  const staff = cast(
    r,
    'baker',
    0,
    -1.36,
    0,
    (p, time) => {
      const t = time % 16;
      const scale = p.root.scale.x;
      const at = smooth((t - 1) / 3) - smooth((t - 9) / 3);
      p.root.position.x = -1.3 + 1.45 * at;
      const right = during(t, 0.6, 1.1, 3.4, 4);
      const left = during(t, 8.6, 9.1, 11.4, 12);
      p.root.rotation.y = 0.85 * right - 0.85 * left;
      const shelf = (floorY + 1.1725 - p.root.position.y) / scale;
      const smell = during(t, 4.2, 4.9, 6.0, 6.6);
      const set = during(t, 6.6, 7.4, 8.0, 8.7) + during(t, 12.2, 13, 14.6, 15.4);
      const steady = 0.006 * sin(time * 6) * (right + left);
      const y = mix(1.21 + 0.05 * smell, shelf + 0.012, set);
      const z = mix(0.37 - 0.03 * smell, 0.43, set);
      // Fingers under the tray, thumbs over the rim.
      for (const [side, s] of [['left', 1], ['right', -1]]) {
        p.aim(side, [-s * 0.35, 0.02, 0.93], [-s * 0.7, 0.7, 0]);
        p.grip(side, 'edge');
        p.place(side, [s * 0.247, y + s * steady - 0.008, z], [0, 0.0, 0.028]);
      }
      p.lean = 0.12 * set + 0.10 * smell - 0.03 * (right + left);
      p.look.set(0, 1.0 + 0.1 * smell, 0.6);
      if (right + left > 0.6) p.look.set(0, 1.4, 1.8);
      if ((t > 6.1 && t < 6.9) || t > 14.4) p.look.set(0.2, 1.45, 1.8);
      const [a, b] = [p.leftHand.position, p.rightHand.position];
      tray.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.014, (a.z + b.z) / 2 + 0.022);
      tray.rotation.set(0, Math.atan2(b.z - a.z, a.x - b.x), (a.y - b.y) * 1.8);
    },
    { lift: 0.15 },
  );
  const tray = r.mover(staff.root);
  r.into(tray, () => {
    r.box(steel, 0, 0, 0, 0.5, 0.006, 0.27, metal);
    for (const s of [-1, 1]) {
      r.box(steel, s * 0.249, 0.006, 0, 0.004, 0.014, 0.27, metal);
      r.box(steel, 0, 0.006, s * 0.134, 0.5, 0.014, 0.004, metal);
    }
    for (let i = 0; i < 8; i++) {
      // Croissants curl around their centre.
      const x = -0.17 + (i % 4) * 0.113;
      const z = i < 4 ? -0.06 : 0.065;
      for (let k = -3; k <= 3; k++) {
        const thin = 1 - abs(k) * 0.2;
        r.add('ball', k % 2 ? 0xc9792f : 0xe0994a, x + k * 0.0135, 0.008 + 0.022 * thin, z - 0.008 + 0.0024 * k * k, 0.0115, 0.026 * thin, 0.030 * thin, bread, 0, -k * 0.17);
      }
    }
  });
  const rise = 0.28;
  const bench = 0.885 / 0.97;
  const helper = cast(r, 'helper', -0.52, -2.62, 0.25, (p, time) => {
    const t = time % 11;
    const work = during(t, 0.2, 0.7, 5.6, 6.1);
    const roll = sin(time * 3.1);
    const push = 0.09 * roll * work;
    const axle = bench + 0.046;
    for (const [side, s] of [['left', 1], ['right', -1]]) {
      p.aim(side, [-s * 0.12, -0.38, 0.92], [0, -0.92, -0.38]);
      p.grip(side, 'wrap');
      p.place(side, [s * 0.185, axle, 0.42 + push], [-s * 0.004, 0, 0.004]);
    }
    // A pinch of flour from the dish, scattered over the dough.
    const flour = during(t, 6.3, 6.9, 9.8, 10.4);
    const over = smooth((t - 7.4) / 0.7);
    const rub = during(t, 8.0, 8.2, 9.4, 9.6);
    if (flour > 0) {
      const rolling = p.right.toArray();
      const spread = [0.02 + 0.10 * sin(time * 2.6) * rub, bench + 0.17 + 0.004 * sin(time * 22) * rub, 0.53];
      const goal = between([-0.36, bench + 0.045, 0.36], spread, over);
      goal[1] += 0.05 * sin(PI * over);
      p.aim('right', between([0.12, -0.38, 0.92], [0.3, -0.62, 0.72], flour), between([0, -0.92, -0.38], [0.4, -0.78, -0.48], flour));
      p.grip('right', 'wrap', 'pinch', flour);
      p.right.set(...between(rolling, p.place('right', goal, [0.036, 0.032, 0.04]).toArray(), flour));
      p.right.y += 0.04 * sin(PI * flour);
    }
    p.held(p.rightHand, 0.036, 0.032, 0.04, spot);
    dusting(time, spot, bench + 0.01, rub > 0.7);
    p.lean = 0.2 + 0.09 * roll * work;
    p.sway = 0.03 * roll * work;
    if (flour > 0.4 && over < 0.4) p.look.set(-0.3, bench, 0.4);
    else p.look.set(0, bench, 0.5);
    if (t > 10.1 && t < 10.9) p.look.set(0.9, 1.3, 1.3);
    pin.position.set(0, axle, 0.42 + push);
    pin.rotation.x = push / 0.034;
  }, { lift: rise });
  const dusting = pinchOf(r, helper.root, [0xfff8e8, 0xf6ead0], 18, 0.0035);
  const pin = r.mover(helper.root);
  r.into(pin, () => {
    r.add('cylinder', 0xd9a868, -0.13, 0, 0, 0.034, 0.26, 0.034, wood, 0, 0, -half);
    r.rod(0x9a5a30, [-0.24, 0, 0], [0.24, 0, 0], 0.013);
  });
  r.at(-0.52, rise, -2.62, 0.25, () => {
    r.box(0x7a4a2a, 0, floorY - rise / 2, 0.1, 1.1, rise, 1.1, planks);
    r.box(0x7a4a2a, 0, floorY + 0.42, 0.46, 0.85, 0.84, 0.42, planks);
    r.box(0xc78a50, 0, floorY + 0.86, 0.46, 0.95, 0.05, 0.52, wood);
    r.turn('plate', 0xf4e2bd, 0, floorY + 0.882, 0.42, 0.2, 0.012, plaster);
    r.turn('bowl', 0xe9dcc4, -0.35, floorY + 0.885, 0.35, 0.065, 0.05, china);
    r.ball(0xfffaf0, -0.35, floorY + 0.92, 0.35, 0.05, 0.014, 0.05, plaster);
  });
}

/* Records: sleeves tipped forward one by one until something stops her; and a regular who has to dance. */
function records(r) {
  const beat = 5.6;
  const staff = cast(
    r,
    'digger',
    -1.1,
    -2.52,
    0,
    (p, time) => {
      const t = time % 13;
      const scale = p.root.scale.x;
      // The sleeve at the back of the crate, on her side.
      const foot = p.from(-1.1, 1.01, -2.10).toArray();
      const tall = 0.53 / scale;
      const edge = (lean) => [0, foot[1] + tall * cos(lean), foot[2] + tall * sin(lean)];
      const find = during(t, 6.6, 7.8, 11.2, 12.2);
      const near = during(t, 5.9, 6.5, 11.9, 12.8);
      const flick = (time * 0.95) % 1;
      const tip = smooth(flick / 0.45);
      const lean = mix(-0.17, 0.05, tip);
      const back = smooth((flick - 0.5) / 0.4);
      const top = edge(mix(lean, -0.17, back));
      p.aim('right', [0.35, -0.35, 0.86], [0, -0.9, -0.4]);
      p.grip('right', 'pinch', 'relax', back * (1 - back) * 3);
      p.place('right', [-0.07, top[1] + 0.05 * sin(PI * back), top[2] - 0.004], [0.036, 0.032, 0.036]);
      const rest = edge(-0.17);
      p.aim('left', [-0.25, -0.35, 0.9], [-0.1, -0.9, -0.35]);
      p.grip('left', 'relax');
      p.place('left', [0.17, rest[1] + 0.012, rest[2]], [-0.03, 0, 0.045]);
      if (near > 0) {
        // Both hands take the sleeve by its sides and draw it up out of the crate.
        const y = mix(rest[1] - 0.09, 1.13, find);
        const z = mix(rest[2] - 0.01, 0.37, find);
        const swing = 0.35 * sin((t - 8) * 1.4) * during(t, 8, 8.6, 10.4, 11);
        for (const [side, s] of [['left', 1], ['right', -1]]) {
          const before = p[side].toArray();
          const e = [s * 0.218 * cos(swing), y, z - s * 0.218 * sin(swing)];
          p.aim(side, [-s * 0.42, 0.12, 0.9], [-s * 0.9, 0.05, -0.42]);
          p.grip(side, 'relax', 'edge', near);
          p[side].set(...between(before, p.place(side, e, [-s * 0.014, 0.004, 0.034]).toArray(), near));
        }
        const [a, b] = [p.leftHand.position, p.rightHand.position];
        sleeve.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + mix(-0.13, 0.03, find), (a.z + b.z) / 2 + 0.032);
        sleeve.rotation.set(-0.16 * (1 - find) + 0.1 * find, Math.atan2(b.z - a.z, a.x - b.x), 0);
      }
      hide(sleeve, near > 0.9);
      hide(flip, near < 0.5 && flick < 0.92);
      flip.position.set(0, foot[1], foot[2]);
      flip.rotation.x = lean;
      const nod = max(0, sin(time * beat)) ** 2;
      p.hip = 0.846 - 0.014 * nod;
      p.tilt = 0.03 * sin(time * beat * 0.5) * (1 - find);
      p.cock = 0.09 * sin(time * beat * 0.5);
      p.lean = 0.12 + 0.03 * nod - 0.03 * find;
      p.look.set(0, 0.98 - 0.06 * nod + 0.15 * find, 0.5);
      if (t > 10.2 && t < 11.3) p.look.set(1.3, 1.4, 1.1);
    },
    { lift: 0.2 },
  );
  const sleeve = r.mover(staff.root);
  r.into(sleeve, () => {
    r.box(0xf1e2c6, 0, 0, 0, 0.44, 0.44, 0.01);
    r.print([949, 688, 70, 72], 0, 0, 0.0065, 0.42, 0.42);
  });
  const flip = r.mover(staff.root);
  r.into(flip, () => r.box(0xc96a3e, 0, 0.27, 0, 0.52, 0.54, 0.010));
  r.box(0x3d3a5e, 1.12, floorY + 0.08, -2.35, 1.1, 0.16, 0.9, planks);
  cast(
    r,
    'dancer',
    1.12,
    -2.35,
    0,
    (p, time) => {
      const b = time * beat * 0.5;
      const bar = floor(time / ((8 * PI) / beat)) % 3;
      const t = (time % ((8 * PI) / beat)) / ((8 * PI) / beat);
      const side = sin(b);
      // Weight drops into each hip on the beat, a touch behind the arms.
      const drop = abs(sin(b - 0.35)) ** 1.5;
      p.root.position.x = 1.12 + 0.085 * sin(b * 0.5);
      p.shift = 0.045 * side;
      p.hip = 0.835 - 0.035 * drop;
      p.tilt = -0.10 * side;
      p.turn = 0.20 * sin(b + 0.6);
      p.cock = 0.12 * sin(b - 0.5);
      p.quick = 1.25;
      const spin = bar === 2 ? smooth((t - 0.45) / 0.35) : 0;
      p.root.rotation.y = 0.3 * sin(time * 0.6) + spin * 2 * PI;
      p.look.set(0.4 * sin(time * 0.6), 1.38, 1.6);
      for (const [name, s] of [['left', 1], ['right', -1]]) {
        if (bar === 0) {
          // Loose fists, rolling past each other.
          const a = b * 2 + (s < 0 ? PI : 0);
          p.aim(name, [-s * 0.55, 0.25, 0.8], [-s * 0.6, -0.55, -0.4]);
          p.grip(name, 'fist');
          p[name].set(s * 0.15 + 0.03 * cos(a), 1.13 + 0.06 * sin(a), 0.31 + 0.04 * cos(a));
        } else if (bar === 1) {
          // Points up and out on one side, then the other.
          const up = smooth(0.5 + s * side * 1.2);
          p.aim(name, between([-s * 0.4, 0.1, 0.9], [s * 0.45, 0.85, 0.3], up), between([-s * 0.8, -0.4, -0.3], [-s * 0.5, 0, 0.85], up));
          p.grip(name, 'fist', 'point', smooth(up * 2.5));
          p[name].set(s * mix(0.17, 0.34, up), mix(1.0, 1.43, up), mix(0.26, 0.24, up));
        } else {
          // Arms out for the spin, hands open.
          const wide = 1 - spin * (1 - spin) * 3;
          p.aim(name, [s * 0.6 * wide, 0.05, 0.75], [0, -1, 0.1]);
          p.grip(name, 'open');
          p[name].set(s * mix(0.14, 0.38, wide), 1.06 + s * 0.05 * side, 0.24);
        }
      }
    },
    { lift: 0.16 },
  );
  // The turntable is playing.
  r.at(-2.34, 0, -roomDepth, 0, () => {
    const platter = r.mover();
    platter.position.set(2.1, floorY + 0.966, 0.3);
    r.into(platter, () => {
      r.turn('cylinder', 0x17161b, 0, 0, 0, 0.18, 0.01, { gloss: 0.2 });
      r.turn('cylinder', 0xd8593a, 0, 0, 0, 0.06, 0.014);
      r.box(0xf3e4c4, 0.035, 0.015, 0, 0.03, 0.003, 0.02);
    });
    r.actions.push((time) => (platter.rotation.y = -time * 3.5));
  });
}

export const staff = [mori, barber, florist, ramen, espresso, books, bakery, records];
