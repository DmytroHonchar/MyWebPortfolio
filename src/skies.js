import * as THREE from 'three';

// The light of the day and the weather. Time runs round a circle and only ever moves
// forward: 0 is evening, 1 night, 2 day, and 3 is evening again.
export const times = ['evening', 'night', 'day'];
const lap = times.length;

// The colours of each hour, in linear light. Anything left out is blended from its neighbours.
//   sky    how the painted sky is tinted     lift   light added to it
//   glow   the band along the horizon        land   how the hills are tinted
//   shade, midtone, sunlit    three tones of the clouds
//   gloom, veil            two tones of the rain clouds
//   above, below, key      light on the buildings from the sky, the street and the sun
//   leaf, stone, front, road, still    trees, pavement, shopfronts, asphalt and puddles
const hours = [
  { at: 0, sky: [0.8, 0.86, 0.88], lift: [0, 0.01, 0.016], glow: [0.1, 0.045, 0.02], land: [0.8, 0.86, 0.88],
    shade: [0.1, 0.165, 0.41], midtone: [0.45, 0.42, 0.57], sunlit: [0.8, 0.77, 0.66], gloom: [0.045, 0.075, 0.15], veil: [0.15, 0.21, 0.34],
    above: [0.5, 0.66, 0.88], below: [0.3, 0.27, 0.29], key: [0.74, 0.56, 0.38], leaf: [0.66, 0.76, 0.68], stone: [0.77, 0.9, 1],
    front: [1, 0.95, 0.9], road: [0.032, 0.081, 0.094], still: [0.017, 0.054, 0.089], lamps: 1, dark: 0, stars: 0, moon: 0.75, rise: 0.7, warm: 0.78 },
  { at: 0.3, sky: [1.15, 0.66, 0.62], lift: [0.05, 0.012, 0.02], glow: [1.05, 0.36, 0.09], land: [0.85, 0.55, 0.62],
    shade: [0.2, 0.1, 0.26], midtone: [0.82, 0.29, 0.22], sunlit: [1, 0.64, 0.3], gloom: [0.09, 0.055, 0.12], veil: [0.38, 0.19, 0.22],
    above: [0.5, 0.44, 0.62], below: [0.33, 0.21, 0.23], key: [0.95, 0.46, 0.2], leaf: [0.6, 0.5, 0.46], stone: [0.85, 0.72, 0.78],
    front: [1, 0.88, 0.82], road: [0.055, 0.05, 0.075], still: [0.14, 0.06, 0.08], dark: 0.25, stars: 0, moon: 0.7, rise: 0.72, warm: 0.85 },
  { at: 0.62, sky: [0.42, 0.3, 0.52], lift: [0.012, 0.006, 0.022], glow: [0.42, 0.13, 0.17], land: [0.3, 0.27, 0.42],
    shade: [0.045, 0.05, 0.16], midtone: [0.24, 0.13, 0.29], sunlit: [0.5, 0.27, 0.36], gloom: [0.03, 0.028, 0.065], veil: [0.11, 0.08, 0.15],
    above: [0.3, 0.31, 0.56], below: [0.18, 0.14, 0.2], key: [0.36, 0.25, 0.28], leaf: [0.3, 0.34, 0.45], stone: [0.5, 0.52, 0.72],
    front: [0.94, 0.83, 0.77], road: [0.024, 0.032, 0.06], still: [0.03, 0.022, 0.05], lamps: 1, dark: 0.65, stars: 0.3, moon: 0.9, rise: 0.86, warm: 0.94 },
  { at: 1, sky: [0.075, 0.15, 0.27], lift: [0.004, 0.009, 0.026], glow: [0.01, 0.028, 0.06], land: [0.06, 0.13, 0.25],
    shade: [0.011, 0.022, 0.066], midtone: [0.03, 0.055, 0.135], sunlit: [0.085, 0.13, 0.24], gloom: [0.006, 0.011, 0.024], veil: [0.02, 0.032, 0.06],
    above: [0.2, 0.29, 0.5], below: [0.115, 0.105, 0.15], key: [0.17, 0.17, 0.22], leaf: [0.12, 0.19, 0.34], stone: [0.31, 0.42, 0.59],
    front: [0.87, 0.77, 0.71], road: [0.012, 0.024, 0.045], still: [0.006, 0.013, 0.03], lamps: 1, dark: 1, stars: 1, moon: 1, rise: 1, warm: 1 },
  { at: 1.32, sky: [0.32, 0.3, 0.5], lift: [0.014, 0.012, 0.03], glow: [0.3, 0.13, 0.2], land: [0.24, 0.27, 0.42],
    shade: [0.05, 0.06, 0.17], midtone: [0.2, 0.15, 0.3], sunlit: [0.45, 0.32, 0.42], gloom: [0.03, 0.035, 0.07], veil: [0.1, 0.1, 0.17],
    above: [0.32, 0.37, 0.6], below: [0.18, 0.16, 0.22], key: [0.3, 0.24, 0.3], leaf: [0.3, 0.36, 0.46], stone: [0.55, 0.6, 0.78],
    front: [0.92, 0.85, 0.82], road: [0.025, 0.037, 0.06], still: [0.03, 0.03, 0.055], lamps: 1, dark: 0.7, stars: 0.35, moon: 0.6, rise: 1, warm: 0.95 },
  { at: 1.6, sky: [1.05, 0.86, 0.84], lift: [0.05, 0.03, 0.045], glow: [0.95, 0.42, 0.28], land: [0.95, 0.85, 0.8],
    shade: [0.2, 0.18, 0.4], midtone: [0.74, 0.42, 0.45], sunlit: [1, 0.78, 0.58], gloom: [0.1, 0.09, 0.15], veil: [0.38, 0.29, 0.34],
    above: [0.56, 0.6, 0.8], below: [0.36, 0.3, 0.32], key: [0.95, 0.66, 0.42], leaf: [0.8, 0.8, 0.68], stone: [1.05, 1, 1.05],
    front: [1.02, 0.95, 0.9], road: [0.075, 0.085, 0.1], still: [0.16, 0.12, 0.14], lamps: 0.6, dark: 0.2, stars: 0, moon: 0, rise: 1.05, warm: 0.7 },
  { at: 2, sky: [1.5, 1.6, 1.16], lift: [0.035, 0.085, 0.07], glow: [0.2, 0.22, 0.16], land: [2.1, 1.75, 0.95],
    shade: [0.35, 0.5, 0.78], midtone: [0.76, 0.85, 0.96], sunlit: [1, 1, 0.95], gloom: [0.2, 0.26, 0.34], veil: [0.46, 0.53, 0.6],
    above: [0.74, 0.84, 0.98], below: [0.54, 0.49, 0.43], key: [1.45, 1.24, 0.92], leaf: [1.3, 1.25, 0.82], stone: [2.1, 2, 1.86],
    front: [1.42, 1.35, 1.24], road: [0.17, 0.18, 0.185], still: [0.2, 0.34, 0.5], lamps: 0, dark: 0, stars: 0, moon: 0, rise: 0.2, warm: 0.6 },
  { at: 2.5, sky: [1.35, 1.15, 0.86], lift: [0.06, 0.05, 0.03], glow: [0.95, 0.55, 0.2], land: [1.6, 1.25, 0.72],
    shade: [0.32, 0.33, 0.56], midtone: [0.88, 0.68, 0.56], sunlit: [1, 0.9, 0.66], gloom: [0.14, 0.15, 0.2], veil: [0.38, 0.36, 0.38],
    above: [0.58, 0.64, 0.78], below: [0.42, 0.34, 0.3], key: [1.15, 0.78, 0.42], leaf: [1.08, 0.96, 0.62], stone: [1.35, 1.24, 1.16],
    front: [1.14, 1.04, 0.93], road: [0.1, 0.105, 0.11], still: [0.16, 0.18, 0.2], lamps: 0.25, dark: 0, stars: 0, moon: 0, rise: 0.4, warm: 0.7 },
];
const names = [...new Set(hours.flatMap(Object.keys))].filter((name) => name !== 'at');
const tracks = names.map((name) => {
  const keys = hours.filter((hour) => name in hour);
  return { name, keys: [...keys, { ...keys[0], at: lap }] };
});

const isColor = (value) => Array.isArray(value);
const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;

// Everything the shaders share. Colours are filled in by set().
export function climate() {
  const now = {};
  for (const { name, keys } of tracks) now[name] = { value: isColor(keys[0][name]) ? new THREE.Color() : 0 };
  Object.assign(now, { cover: { value: 0 }, wet: { value: 1 }, falling: { value: 0 }, rainbow: { value: 0 } });
  now.shelter = { value: new THREE.Vector2() };
  const cloudy = new THREE.Color();

  // time runs from 0 to 3; rain from 0, clear, to 1, pouring.
  function set(time, rain) {
    const t = THREE.MathUtils.euclideanModulo(time, lap);
    for (const { name, keys } of tracks) {
      const next = keys.findIndex((key) => key.at > t);
      const a = keys[next - 1],
        b = keys[next];
      const k = (t - a.at) / (b.at - a.at);
      if (isColor(a[name])) now[name].value.setRGB(...a[name].map((v, i) => v + (b[name][i] - v) * k));
      else now[name].value = a[name] + (b[name] - a[name]) * k;
    }
    // Clouds roll in before the first drops, and part after the last ones.
    const cover = smooth(rain, 0, 0.62);
    now.cover.value = cover;
    now.falling.value = smooth(rain, 0.38, 1);
    // Under cloud the sun goes and everything turns a soft blue-grey.
    for (const [name, r, g, b, grey] of [
      ['above', 0.74, 0.82, 0.92, 0.25],
      ['below', 0.7, 0.76, 0.86, 0.3],
      ['key', 0.2, 0.23, 0.28, 0.6],
      ['leaf', 0.62, 0.72, 0.8, 0.15],
      ['stone', 0.66, 0.74, 0.84, 0.2],
      ['front', 0.86, 0.88, 0.92, 0.1],
      ['road', 0.6, 0.7, 0.8, 0.2],
      ['land', 0.5, 0.6, 0.72, 0.35],
      ['still', 0.6, 0.7, 0.8, 0.45],
    ]) {
      const color = now[name].value;
      const level = color.r * 0.3 + color.g * 0.59 + color.b * 0.11;
      cloudy.setRGB(level, level, level).lerp(color, 1 - grey);
      cloudy.setRGB(cloudy.r * r, cloudy.g * g, cloudy.b * b);
      color.lerp(cloudy, cover);
    }
    // A dark afternoon brings the lamps on early.
    now.lamps.value = Math.max(now.lamps.value, cover * 0.75);
  }
  return { ...now, set };
}

// Lamps come on shop by shop. Returns 0 to 1 for the shop at this place on the street.
export function power(lamps, index) {
  const order = ((index * 5 + 2) % 8) / 7;
  return clamp(lamps * 1.9 - order * 0.9, 0, 1);
}

// Moves at an even pace, but starts and stops gently.
export function glide(length) {
  let value = 0,
    speed = 0,
    goal = 0;
  return {
    get value() {
      return value;
    },
    get goal() {
      return goal;
    },
    get resting() {
      return value === goal;
    },
    jump(to) {
      value = goal = to;
      speed = 0;
    },
    aim(to) {
      goal = to;
    },
    step(dt) {
      const gap = goal - value;
      if (!gap) return;
      const pace = Math.max(1, Math.abs(gap)) / length;
      const wanted = Math.sign(gap) * Math.min(pace, Math.abs(gap) * 1.6 + 0.012);
      speed = THREE.MathUtils.damp(speed, wanted, 2.6, dt);
      value += speed * dt;
      if (Math.abs(goal - value) < 0.0015 || (goal - value) * gap < 0) {
        value = goal;
        speed = 0;
      }
    },
  };
}
