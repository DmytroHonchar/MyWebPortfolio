import * as THREE from 'three';

const { sin, cos, PI } = Math;
const smooth = THREE.MathUtils.smoothstep;

// Distance along the lowest wire, measured from the post at the previous shop.
// Leave some stretches empty. The pairs face each other on the wire.
const perches = [
  [7, 0.675, 1], [7, 0.74, -1],
  [1, 0.715, -1],
  [4, 0.18, 1], [4, 0.245, -1],
  [5, 0.60, 1],
];

// Place a few moths around the lanterns, the bookshop lamp and two street lights.
const lamps = [
  [0, 2.94, 2.35, 0.795, 3],
  [1, 3.66, 4.3, 1.865, 2],
  [3, -2.94, 2.35, 0.795, 2],
  [5, 1.2, 2.48, 0.34, 2],
  [6, 3.66, 4.3, 1.865, 2],
];

export function wildlife(scene, air, places, wires) {
  const birds = perches.map(([post, u, direction], i) => {
    const wire = wires[post];
    const at = wire.getPointAt(u);
    const line = wire.getTangentAt(u);
    return {
      at, direction, yaw: Math.atan2(-line.z, line.x),
      size: 0.92 + 0.13 * (i % 3), phase: i * 2.17, flight: 1,
    };
  });
  const moths = [];
  for (const [index, x, y, z, count] of lamps) {
    for (let i = 0; i < count; i++) {
      const base = places[index].clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
      moths.push({ base, phase: index * 1.8 + i * 2.3, radius: 0.29 + i * 0.09 });
    }
  }

  // Each little shape is an ellipsoid. Share one buffer and skip the reflection pass.
  const batch = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 7),
    new THREE.MeshLambertMaterial({ emissive: 0x090706 }),
    birds.length * 14 + moths.length * 2,
  );
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  batch.layers.set(1);
  batch.frustumCulled = false;
  scene.add(batch);
  const pose = new THREE.Object3D(), part = new THREE.Object3D();
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  function oval(tint, x, y, z, w, h, d, roll = 0, tilt = 0) {
    part.position.set(x, y, z);
    part.rotation.set(roll, 0, tilt);
    part.scale.set(w, h, d);
    part.updateMatrix();
    batch.setMatrixAt(batch.count, matrix.multiplyMatrices(pose.matrix, part.matrix));
    batch.setColorAt(batch.count++, color.set(tint));
  }

  function sparrow(bird, clock) {
    const { at, direction, yaw, phase, size, flight } = bird;
    const t = clock + phase;
    const away = Math.abs(flight);
    const spread = smooth(away, 0, 0.09);
    const beat = sin(t * 43) * spread;
    // Approach and leave from different sides, clear of the higher wires.
    const along = direction * flight * 5.2, out = 2.7 * away;
    const hop = Math.max(0, sin(t * 0.92)) ** 150 * 0.066 * (1 - spread);
    pose.position.set(
      at.x + cos(yaw) * along + sin(yaw) * out,
      at.y + 0.013 + hop + 1.6 * away + 6.8 * away * away - 0.021 * beat,
      at.z - sin(yaw) * along + cos(yaw) * out,
    );
    pose.rotation.set(0, yaw + (direction < 0 ? PI : 0) - direction * (0.25 + 0.23 * sin(t)), flight * 0.55, 'YXZ');
    pose.scale.setScalar(size * (1 - smooth(away, 0.7, 1)));
    pose.updateMatrix();
    const ink = 0x25202b;
    const nod = 0.015 * (Math.max(0, cos(t * 2.3)) ** 12 + 0.2 * sin(t * 4));
    oval(0x604238, 0, 0.111, 0, 0.115, 0.079, 0.075, 0, 0.38);
    oval(0xd9b88a, 0.034, 0.099, 0, 0.077, 0.066, 0.069);
    oval(0x382a2b, 0.072, 0.182 - nod, 0, 0.064, 0.06, 0.061);
    oval(0xb37537, 0.14, 0.17 - nod, 0, 0.042, 0.016, 0.02, 0, -0.12);
    oval(ink, -0.13, 0.068, 0, 0.102, 0.014, 0.04, 0, 0.31);
    for (const s of [-1, 1]) {
      oval(0xe1bb90, 0.069, 0.163 - nod, s * 0.046, 0.041, 0.031, 0.014);
      oval(ink, 0.094, 0.185 - nod, s * 0.055, 0.011, 0.011, 0.008);
      oval(ink, 0.017, 0.034, s * 0.029, 0.008, 0.04, 0.007, 0, -0.2);
      const angle = 0.98 * beat + 0.2 * spread;
      const span = 0.115 * spread;
      oval(0x393139, -0.04, 0.125 + span * sin(angle), s * (0.06 + span * cos(angle)),
        0.103 - 0.045 * spread, 0.049 - 0.037 * spread, 0.023 + span, -s * angle, 0.34 * (1 - spread));
    }
  }

  // Pale wings catch the bulb light, which is baked into the buildings.
  const cream = new THREE.Color(4.5, 3.1, 1.55);
  function moth({ base, phase, radius }, clock, light) {
    const t = phase + clock * (1.5 + 0.25 * sin(phase));
    const a = t + 0.38 * sin(t * 2.3);
    pose.position.set(radius * cos(a), 0.22 * sin(t * 1.7) + 0.08 * cos(t * 4.1), 0.24 + 0.2 * sin(a));
    pose.rotation.set(0.38 * sin(t * 4), 0.52 * cos(t), 0.6 * sin(t * 2.6));
    pose.scale.setScalar(light * (1.15 + 0.15 * cos(phase)));
    pose.updateMatrix();
    pose.matrix.premultiply(base);
    const flap = 0.5 + 0.77 * sin(clock * 49 + phase);
    for (const s of [-1, 1]) {
      oval(cream, s * 0.019 * cos(flap), 0.018 * sin(flap), 0, 0.021, 0.009, 0.014, 0, s * flap);
    }
  }

  return (clock, dt, still) => {
    batch.count = 0;
    for (const bird of birds) {
      // -1 approaches, 0 is perched, +1 has flown away. If a shower
      // interrupts a landing, carry on through without reversing in midair.
      const day = air.lamps.value < 0.135 + 0.08 * bird.direction;
      const land = day && air.cover.value < 0.24 + 0.16 * bird.direction;
      if (still) bird.flight = land ? 0 : 1;
      else if (bird.flight === 1 && land) bird.flight = -1;
      else if (bird.flight < 0) bird.flight = Math.min(0, bird.flight + dt * 0.82);
      else if (bird.flight > 0 || !land) bird.flight = Math.min(1, bird.flight + dt * 1.1);
      if (Math.abs(bird.flight) < 1) sparrow(bird, clock);
    }
    const light = smooth(air.dark.value, 0.35, 0.9) * (1 - smooth(air.falling.value, 0, 0.48));
    if (light > 0) for (const insect of moths) moth(insect, clock, light);
    batch.visible = batch.count > 0;
    if (batch.visible) {
      batch.instanceMatrix.needsUpdate = true;
      batch.instanceColor.needsUpdate = true;
    }
  };
}
