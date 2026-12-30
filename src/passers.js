import * as THREE from 'three';
import { Person, smooth } from './people.js';
import { power } from './skies.js';
import { Room, floorY } from './rooms.js';

// People out for a walk along the pavement. They keep near the shop you are looking at,
// come round the corner now and then, and put their umbrellas up when it starts to rain.
const { sin, cos, PI, max, min, abs, hypot, floor } = Math;
const corner = PI / 8;

// Measure the route in metres. Each shop has a straight stretch between two
// circular bends. A shoe at a given distance stays put even as the body turns.
function pavement(out) {
  const bend = 2.35;
  const straight = (out - bend) * Math.tan(corner);
  const length = 2 * (straight + bend * corner);

  function sample(distance, way, offset, position) {
    const shop = Math.round(distance / length);
    const along = distance - shop * length;
    const angle = shop * 2 * corner;
    const arc = (Math.sign(along) * max(0, abs(along) - straight)) / bend;
    const x = THREE.MathUtils.clamp(along, -straight, straight) + bend * sin(arc);
    const z = out - bend * (1 - cos(arc));
    const yaw = angle + arc + (way * PI) / 2;
    position.x = x * cos(angle) + z * sin(angle) + offset * cos(yaw);
    position.z = z * cos(angle) - x * sin(angle) - offset * sin(yaw);
    return yaw;
  }
  return { sample, metresPerRadian: length / (2 * corner) };
}

// A soft patch of shade that follows the feet.
function footprint() {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 at;void main(){at=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 at;void main(){gl_FragColor=vec4(.01,.015,.03,.55*(1.-smoothstep(.12,.5,length(at))));}',
    }),
  );
  mesh.layers.set(1);
  return mesh;
}

export function passersBy(scene, lights, climate, { radius, circuits, halo }) {
  const street = new Room(lights, new THREE.Matrix4(), halo);
  street.outdoors = true;
  const lamps = street.uniforms.lamps.value;
  const ground = 0.213;
  const up = ground - floorY;
  // The vending machine reaches 1.5 m out and the kerb starts at 1.88 m.
  const path = pavement(radius + 1.75);
  const group = [
    { name: 'stroller', stride: 1.01, offset: 0, phase: 0 },
    { name: 'child', stride: 0.745, offset: 0.045, phase: 0.31 },
  ].map((walker) => {
    const person = new Person(street, 0, 0, 0, walker.name, { lift: up });
    const shade = footprint();
    street.group.add(shade);
    return { ...walker, person, shade, open: 0, gait: { pelvis: 0, toeOut: 0.055 } };
  });
  let distance = 0.46 * path.metresPerRadian,
    way = -1,
    pause = 4,
    away = false,
    facing = 0,
    last = null;
  const edges = { '-1': 1.2, 1: 1.2 };
  const handle = new THREE.Vector3(-0.17, 1.1, 0.235);
  const spot = new THREE.Vector3();

  function step(time, heading, still) {
    const dt = last === null ? 0 : min(0.1, time - last);
    last = time;
    const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
    // Out of sight round a corner, they wait a little and come back from one side or the other.
    facing = heading;
    const round = wrap(distance / path.metresPerRadian - heading);
    away = abs(round) > edges[round < 0 ? -1 : 1];
    if (away) {
      pause -= dt;
      if (pause <= 0) {
        way = sin(time * 3.7) > 0 ? 1 : -1;
        distance = (heading - way * (edges[-way] - 0.02)) * path.metresPerRadian;
        pause = 5 + 6 * abs(sin(time * 1.3));
        for (const { person } of group) person.last = null;
      }
    } else distance += way * 0.9 * dt;
    const wet = climate.falling.value > 0.03;
    for (const walker of group) {
      const { person, shade } = walker;
      // The child drifts a little behind and catches up again.
      const gap = walker.name === 'child' ? 0.9 + 0.095 * sin(distance * 0.94) : 0;
      const at = distance - way * gap;
      const { position, rotation } = person.root;
      rotation.y = path.sample(at, way, way * walker.offset, position);
      if (still && walker.open !== Number(wet)) person.last = null;
      walker.open = still || dt === 0 ? Number(wet) : THREE.MathUtils.damp(walker.open, Number(wet), 3.2, dt);
      walk(walker, at, time);
      person.update(time, walker.gait);
      shade.position.set(position.x, ground + 0.002, position.z);
      const size = person.rig.size * (0.75 + 0.35 * walker.open);
      shade.scale.set(size, 1, size);
    }
    const { x, z } = group[0].person.root.position;
    light(Math.atan2(x, z));
  }

  // One cycle runs from heel strike to the same heel's next strike. For the
  // first 60% the sole rocks over a fixed footprint. Both feet briefly bear weight.
  function placeFeet(walker, at, cycle) {
    const { person: p, stride, offset } = walker;
    const small = walker.name === 'child';
    const size = p.rig.size;
    for (let i = 0; i < 2; i++) {
      const foot = p.feet[i];
      const side = i ? -1 : 1;
      const phase = cycle + i / 2 - floor(cycle + i / 2);
      const swing = max(0, (phase - 0.6) / 0.4);
      const landing = at + way * stride * (0.24 - phase + smooth(swing));
      foot.at.y = ground;
      foot.yaw = path.sample(landing, way, way * offset + side * size * 0.065, foot.at);

      // Rotate about the heel on landing, the toe on push-off. The ankle
      // follows the pivot so neither end of the boot cuts into the paving.
      const roll =
        0.53 * smooth((phase - 0.4) / 0.26) -
        0.68 * smooth((phase - 0.66) / 0.26) -
        0.15 * (1 - smooth(phase / 0.09));
      const pivot = phase < 0.1 ? -0.076 : THREE.MathUtils.lerp(0.148, -0.076, smooth((phase - 0.78) / 0.12));
      const forward = size * (pivot * (1 - cos(roll)) + p.rig.ankle * sin(roll));
      const yaw = foot.yaw + side * walker.gait.toeOut;
      foot.at.x += forward * sin(yaw);
      foot.at.z += forward * cos(yaw);
      foot.roll = roll;
      foot.lift =
        pivot * sin(roll) + p.rig.ankle * (cos(roll) - 1) + (small ? 0.046 : 0.032) * sin(PI * swing) ** 2;
    }
  }

  function walk(walker, at, time) {
    const p = walker.person;
    const small = walker.name === 'child';
    const cycle = (way * at) / walker.stride + walker.phase;
    placeFeet(walker, at, cycle);

    // Transfer weight to the supporting foot and counter-rotate the shoulders.
    const beatAngle = 2 * PI * cycle;
    const support = sin(beatAngle - 0.25);
    const reach = cos(beatAngle);
    const s = smooth(walker.open);
    p.hip = (small ? 0.824 : 0.826) - (small ? 0.021 : 0.018) * cos(2 * beatAngle - 0.79);
    p.lean = small ? 0.065 : 0.042;
    p.sway = 0;
    p.shift = 0.026 * support;
    p.tilt = -0.027 * support;
    walker.gait.pelvis = -0.074 * reach;
    p.turn = (0.092 - 0.035 * s) * reach;
    p.quick = 1.5;

    // A small lead compensates for the springs that soften the hand motion.
    const arm = (small ? 0.18 : 0.15) * cos(beatAngle + 0.25);
    const handY = p.hip - 0.113 + 0.9 * arm * arm;
    p.grip('left', 'relax');
    p.left.set(0.218 + p.shift, handY, 0.054 - arm);
    p.leftTurn.set(1.34 + arm * 1.7, 0, 0);
    p.right.set(-0.218 + p.shift, handY, 0.054 + arm);
    p.rightTurn.set(1.34 - arm * 1.7, 0, 0);
    p.grip('right', 'relax', 'wrap', s);
    p.prop = max(0, walker.open * 1.18 - 0.18);
    // The stick leans back a little, over the head.
    if (s > 0.02) {
      p.wield('right', [0.13, 1, -0.16], [0.75, 0, 0.5]);
      p.right.lerp(handle, s);
    }

    // The child looks up first, then Mum glances back and answers.
    const beat = time % 10;
    p.smile = small ? 0.5 : 0.2;
    p.talk = 0;
    p.look.set(0, 1.4, 3);
    if (small && beat > 2.3 && beat < 4.8) {
      p.look.set(-way * 0.18, 2.65, 1.32);
      p.talk = Number(beat < 3.5);
    } else if (!small && beat > 3.3 && beat < 4.65) {
      p.look.set(way * 1.7, 0.73, 0.48);
      p.talk = Number(beat > 3.65);
    } else if (small && beat > 7.8 && beat < 8.8) {
      p.look.set(0.3, 2.6, 1.6);
    } else if (small ? beat < 1.5 : beat > 6 && beat < 7.7) {
      p.look.set(way * 1.8, 1.55, 1.6);
    }
  }

  // The nearest two street lamps, and the glow from the shop they are passing.
  function light(angle) {
    const shop = Math.round(angle / (2 * corner));
    const place = (slot, a, r, y, strength) => {
      const index = THREE.MathUtils.euclideanModulo(floor(a / (2 * corner) + 0.5), circuits.length);
      lamps[slot].set(r * sin(a), y, r * cos(a), strength * power(climate.lamps.value, index));
    };
    const post = hypot(radius + 1.86, 3.66);
    place(0, (shop + 0.5) * 2 * corner, post, 4.3 + up, 2.6);
    place(1, (shop - 0.5) * 2 * corner, post, 4.3 + up, 2.6);
    place(2, angle, radius + 0.1, 1.7, 1.1);
    // Light thrown back from the wet road fills in the faces.
    place(3, angle, radius + 3.4, 2.2, 1.5);
  }

  street.finish(scene);
  street.animate = (time, heading = 0, still = false) => {
    step(time, heading, still);
    for (const { person } of group) {
      person.root.updateMatrixWorld(true);
      person.settle();
    }
  };
  street.look = (camera, close) => {
    street.uniforms.eye.value.copy(camera.position);
    street.group.visible = !close && !away;
    // They come and go just outside the picture, or behind the corner on a wide screen.
    for (const side of [-1, 1]) {
      let edge = 0.84;
      for (; edge < 1.4; edge += 0.14) {
        const a = facing + side * (edge - 0.1);
        spot.y = 1;
        path.sample(a * path.metresPerRadian, side, 0, spot);
        if (abs(spot.project(camera).x) > 1.12) break;
      }
      edges[side] = edge;
    }
  };
  street.group.visible = true;
  return street;
}
