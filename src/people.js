import { modelBuffer, modelResponse, yieldPage } from './assets.js';
import * as THREE from 'three';
import { faceUniforms } from './faces.js';
import { floorY } from './rooms.js';

// The staff and customers. Their bodies are sculpted in Blender (art/people.py).
// Here each one gets a skeleton that moves with weight: an act says where the hands
// and eyes should go, and springs, planted feet and balance carry the rest.
// A person faces +Z, with their left hand on +X.
const { sin, cos, PI, min, max, abs, hypot } = Math;
const V = THREE.Vector3;
const vec = (a) => new V(...a);

const { bones, grip, fingers, people, bytes } = __CAST__;
const models = Object.fromEntries(Object.entries(people).map(([name, p]) =>
  [name, { geometry: new THREE.BufferGeometry(), rig: p.rig }]));
const library = { bones: Object.fromEntries(bones.map((bone, i) => [bone, i])), count: bones.length, grip, fingers, cast: models };

export async function loadPeople(url, ready) {
  const response = await modelResponse(url);
  const reader = response.headers.has('Content-Encoding') && response.body?.getReader();
  const buffer = reader ? new ArrayBuffer(bytes) : await modelBuffer(url, response);
  const data = new Uint8Array(buffer);
  let received = reader ? 0 : data.length;
  for (const [name, p] of Object.entries(people)) {
    const end = p.index + p.indices * 2;
    while (received < end) {
      if (!reader) throw new Error('Incomplete people file');
      const { done, value } = await reader.read();
      if (done) throw new Error('Incomplete people stream');
      data.set(value, received);
      received += value.length;
    }
    const { geometry } = models[name];
    // Points are stored as steps from one to the next, a coordinate at a time.
    const steps = (Type, key, size, count) => {
      const length = size * count;
      const packed = new Uint8Array(buffer, p[key], length * Type.BYTES_PER_ELEMENT);
      const out = new Type((size === 3 ? 4 : size) * count);
      const stride = out.length / count;
      for (let k = 0; k < size; k++) {
        let value = 0;
        for (let i = 0; i < count; i++) {
          const j = k * count + i;
          let delta = packed[j];
          if (Type === Int16Array) {
            const code = delta | (packed[length + j] << 8);
            delta = (code >>> 1) ^ -(code & 1);
          }
          value += delta;
          out[i * stride + k] = value;
        }
      }
      return out;
    };
    const read = (Type, key, size, normalized = false) =>
      new THREE.BufferAttribute(steps(Type, key, size, p.vertices), 4, normalized);
    geometry.setAttribute('position', read(Int16Array, 'position', 3));
    geometry.setAttribute('normal', read(Int8Array, 'normal', 3, true));
    geometry.setAttribute('tone', read(Uint8Array, 'tone', 3, true));
    geometry.setAttribute('surface', read(Uint8Array, 'surface', 3));
    geometry.setAttribute('joints', read(Uint8Array, 'joints', 4));
    geometry.setAttribute('weights', read(Uint8Array, 'weights', 4, true));
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(steps(Int16Array, 'index', 1, p.indices).buffer), 1));
    ready();
    await yieldPage();
  }
}

// A value with momentum: it speeds up, overshoots a little and settles.
class Spring {
  constructor(size, speed, damping) {
    this.at = new Float64Array(size);
    this.speed = new Float64Array(size);
    this.pull = (2 * PI * speed) ** 2;
    this.drag = 2 * damping * 2 * PI * speed;
  }
  tune(speed, damping) {
    this.pull = (2 * PI * speed) ** 2;
    this.drag = 2 * damping * 2 * PI * speed;
  }
  snap(goal) {
    this.at.set(goal);
    this.speed.fill(0);
  }
  step(goal, dt) {
    for (let i = 0; i < this.at.length; i++) {
      this.speed[i] += (this.pull * (goal[i] - this.at[i]) - this.drag * this.speed[i]) * dt;
      this.at[i] += this.speed[i] * dt;
    }
  }
}

const [t1, t2, t3, t4, t5] = Array.from({ length: 5 }, () => new V());
const basis = new THREE.Matrix4();
const spare = new THREE.Matrix4();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const one = new V(1, 1, 1);
const arc = new THREE.Quaternion();
const facing = new THREE.Quaternion();

// A frame with Y along a limb and Z towards the bend.
function limbFrame(out, origin, along, pole) {
  t4.copy(pole).addScaledVector(along, -pole.dot(along));
  if (t4.lengthSq() < 1e-8) t4.set(0, 0, 1).addScaledVector(along, -along.z);
  t4.normalize();
  t5.crossVectors(along, t4);
  return out.makeBasis(t5, along, t4).setPosition(origin);
}

const hipAt = 0.86;
const spineAt = 0.97;
const chestAt = 1.12;
const neckAt = 1.355;
const down = new V(0, -1, 0);
const ahead = new V(0, 0, 1);
const behind = new V(0, 0, -1);
const upward = new V(0, 1, 0);

// How far each finger joint closes: index finger, then the other three, in radians.
// `thumb` is where the tip of the thumb goes, in the left hand's space
// (fingers along Z, thumb side up, palm towards -X).
const grips = {
  open: { index: [0.06, 0.12, 0.08], rest: [0.08, 0.14, 0.1], thumb: [-0.008, 0.066, 0.004] },
  relax: { index: [0.3, 0.42, 0.25], rest: [0.5, 0.62, 0.38], thumb: [-0.024, 0.05, 0.006] },
  flat: { index: [0, 0.02, 0.02], rest: [0, 0.02, 0.02], thumb: [0.006, 0.062, 0.004] },
  // Round a handle that lies across the palm.
  wrap: { index: [1.05, 1.35, 0.75], rest: [1.12, 1.42, 0.8], thumb: [-0.036, 0.024, 0.016] },
  // Round something wider, like a cup or a bottle.
  cup: { index: [0.62, 0.75, 0.45], rest: [0.66, 0.8, 0.5], thumb: [-0.052, 0.036, 0.012] },
  fist: { index: [1.3, 1.6, 0.9], rest: [1.35, 1.65, 0.95], thumb: [-0.034, 0.012, 0.012] },
  // Thumb and first finger meet, the others fold loosely.
  pinch: { index: [0.72, 0.82, 0.34], rest: [0.85, 0.95, 0.5], thumb: [-0.036, 0.034, 0.034] },
  // Fingertips down, knuckles forward: how a cook holds food to be cut.
  claw: { index: [0.5, 0.95, 0.65], rest: [0.5, 0.98, 0.68], thumb: [-0.03, 0.04, 0.016] },
  // Holds a sheet or a book by its edge: straight fingers on one side, thumb on the other.
  edge: { index: [0.42, 0.2, 0.1], rest: [0.45, 0.22, 0.12], thumb: [-0.044, 0.036, 0.022] },
  point: { index: [0.1, 0.12, 0.08], rest: [1.25, 1.5, 0.85], thumb: [-0.03, 0.02, 0.014] },
};
export const gripList = Object.fromEntries(Object.entries(grips).map(([key, g]) => [key, [...g.index, ...g.rest, ...g.thumb]]));

export class Person {
  constructor(r, x, z, facing, name, { seated = false, lift = 0 } = {}) {
    const { geometry, rig } = library.cast[name];
    const { bones } = library;
    this.geometry = geometry;
    this.rig = rig;
    this.seated = seated;
    this.root = r.mover();
    this.root.position.set(x, floorY + lift, z);
    this.root.rotation.y = facing;
    this.root.scale.setScalar(rig.size);

    // What an act may set. Hands: where the palm is, and how it is turned
    // (0,0,0 is a handshake: fingers forward, thumb up; x tips the fingers down).
    this.hip = hipAt - 0.014;
    this.sway = 0;
    this.shift = 0;
    this.lean = this.turn = this.tilt = this.cock = 0;
    this.left = new V(0.22, 0.86, 0.1);
    this.right = new V(-0.22, 0.86, 0.1);
    this.leftTurn = new THREE.Euler(1.25, 0, 0, 'YXZ');
    this.rightTurn = new THREE.Euler(1.25, 0, 0, 'YXZ');
    this.look = new V(0, 1.2, 1);
    // How open the umbrella is, how much of a smile, and whether they are talking.
    this.prop = 0;
    this.smile = 0;
    this.talk = 0;
    this.room = r;
    this.face = faceUniforms(rig);
    this.quick = 1;
    this.leftFoot = new V(rig.leg + 0.02, 0, 0.02);
    this.rightFoot = new V(-rig.leg - 0.02, 0, -0.01);

    this.leftHand = r.mover(this.root);
    this.rightHand = r.mover(this.root);
    this.phase = (x * 3.7 + z * 1.9 + 20) % 6.3;
    this.springs = {
      body: new Spring(7, 1.25, 0.85),
      head: new Spring(3, 1.9, 0.8),
      eyes: new Spring(2, 7, 1),
      left: new Spring(3, 2.6, 0.72),
      right: new Spring(3, 2.6, 0.72),
      tail: new Spring(2, 1.6, 0.28),
      // smile, brow lift, happy eyes, open mouth
      mood: new Spring(4, 1.7, 0.95),
    };
    this.turns = [new THREE.Quaternion(), new THREE.Quaternion()];
    this.grips = { left: [...gripList.relax], right: [...gripList.relax] };
    this.fingers = { left: new Spring(9, 3.4, 0.9), right: new Spring(9, 3.4, 0.9) };
    this.feet = [0, 1].map(() => ({ at: new V(), from: new V(), to: new V(), yaw: 0, yawFrom: 0, yawTo: 0, t: 1, lift: 0 }));
    this.elbows = [0, 0];
    this.last = null;

    this.pose = Array.from({ length: library.count }, () => new THREE.Matrix4());
    this.skin = Array.from({ length: library.count }, () => new THREE.Matrix4());
    this.inverse = this.pose.map(() => new THREE.Matrix4());
    this.bone = (key) => this.pose[bones[key]];
    const bind = (key, matrix) => this.inverse[bones[key]].copy(matrix).invert();
    const at = (x0, y0, z0) => new THREE.Matrix4().makeTranslation(x0, y0, z0);
    const neck = vec(rig.neck);
    bind('hips', at(0, hipAt, 0));
    bind('spine', at(0, spineAt, 0));
    bind('chest', at(0, chestAt, -0.01));
    bind('neck', at(0, neckAt, -0.015));
    bind('head', at(...rig.neck));
    bind('tail', at(neck.x, neck.y + 0.12, neck.z - 0.06));
    this.shoulder = vec(rig.shoulder);
    const elbow = vec(rig.elbow);
    const wrist = vec(rig.wrist);
    this.armDown = new V().subVectors(elbow, this.shoulder).normalize();
    this.upper = elbow.distanceTo(this.shoulder);
    this.fore = wrist.distanceTo(elbow);
    this.thigh = hipAt - rig.knee;
    this.shin = rig.knee - rig.ankle;
    const h = rig.hand;
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const flip = (a) => new V(a.x * s, a.y, a.z);
      const arm = flip(t1.subVectors(elbow, this.shoulder).normalize().clone());
      bind(`arm${side}`, limbFrame(basis, flip(this.shoulder), arm, behind));
      bind(`fore${side}`, limbFrame(basis, flip(elbow), arm, behind));
      bind(`elbow${side}`, basis);
      bind(`turn${side}`, basis);
      bind(`swing${side}`, at(s * this.shoulder.x, this.shoulder.y, this.shoulder.z));
      const thumb = flip(new V(h[3], h[4], h[5]));
      const fingers = flip(new V(h[6], h[7], h[8]));
      const across = new V().crossVectors(thumb, fingers);
      bind(`hand${side}`, basis.makeBasis(across, thumb, fingers).setPosition(flip(vec(rig.grip))));
      if (s < 0) bind('prop', basis);
      for (const part of ['index', 'rest', 'thumb']) {
        const joints = library.fingers[part];
        for (let i = 0; i < joints.length - 1; i++) {
          const [jx, jy, jz] = joints[i];
          bind(`${part}${i + 1}${side}`, spare.copy(basis).multiply(at(jx * s, jy, jz)));
        }
      }
      bind(`thigh${side}`, limbFrame(basis, t1.set(s * rig.leg, hipAt, 0), down, ahead));
      bind(`shin${side}`, limbFrame(basis, t1.set(s * rig.leg, rig.knee, 0), down, ahead));
      bind(`foot${side}`, at(s * rig.leg, rig.ankle, 0));
    }
    r.person(this, geometry);
  }

  // Closes the fingers into a grip, or part of the way from one grip to another.
  grip(side, name, to, share = 1) {
    const from = gripList[name];
    const goal = this.grips[side];
    for (let i = 0; i < 9; i++) goal[i] = to ? from[i] + (gripList[to][i] - from[i]) * share : from[i];
  }
  // Turns a hand so its fingers point along `along` and its palm faces `palm`.
  aim(side, along, palm) {
    const s = side === 'left' ? 1 : -1;
    const z = t1.set(...along).normalize();
    const x = t2.set(...palm).multiplyScalar(-s);
    x.addScaledVector(z, -x.dot(z)).normalize();
    this[`${side}Turn`].setFromRotationMatrix(spare.makeBasis(x, t3.crossVectors(z, x), z), 'YXZ');
  }
  // Turns a hand so the handle in its fist points along `tool` on the thumb side.
  // `slant` lays the handle across the palm, as people really hold a knife or a brush.
  wield(side, tool, palm, slant = 0.6) {
    const s = side === 'left' ? 1 : -1;
    const y = t1.set(...tool).normalize();
    const x = t2.set(...palm).multiplyScalar(-s);
    x.addScaledVector(y, -x.dot(y)).normalize();
    const m = spare.makeBasis(x, y, t3.crossVectors(x, y)).multiply(basis.makeRotationX(-slant));
    this[`${side}Turn`].setFromRotationMatrix(m, 'YXZ');
  }
  // A place in the room, seen from this person's own feet.
  from(x, y, z, out = new V()) {
    const { root } = this;
    out.set(x, y, z).sub(root.position).applyAxisAngle(upward, -root.rotation.y);
    return out.divideScalar(root.scale.x);
  }

  // Moves a hand so that a point on what it holds lands on `spot`.
  // `offset` is measured in `node`, or in the hand itself. Turn the hand first.
  place(side, spot, offset, node) {
    const o = t1.set(...offset);
    if (node) o.applyQuaternion(node.quaternion).add(node.position);
    o.applyQuaternion(turnOf(this[`${side}Turn`]));
    return this[side].set(...spot).sub(o);
  }
  // Closes a hand round something upright, like a cup, with its middle at `spot`.
  hug(side, spot, along, palm, radius) {
    this.aim(side, along, palm);
    return this.place(side, spot, [(side === 'left' ? -1 : 1) * (radius - 0.0085), 0, 0.012]);
  }

  // Where a point held in a hand is, in the person's own space.
  held(hand, x, y, z, out = new V()) {
    return out.set(x, y, z).applyQuaternion(hand.quaternion).add(hand.position);
  }
  // Rest the hands at the sides or in the lap.
  relax(side) {
    const s = side === 'left' ? 1 : -1;
    if (this.seated) {
      this[side].set(s * 0.1, this.hip + 0.13, 0.32);
      this[`${side}Turn`].set(0.25, -s * 0.5, s * 1.35);
    } else {
      this[side].set(s * 0.235, 0.80, 0.07);
      this[`${side}Turn`].set(1.3, 0, 0);
    }
  }

  // Feet stay where they were put, and step when the body has moved on.
  walk(dt, snap) {
    const { root, feet } = this;
    root.updateMatrix();
    const yaw = root.rotation.y;
    const scale = root.scale.x;
    if (!this.was) this.was = root.position.clone();
    const speed = dt > 0 ? t1.subVectors(root.position, this.was).divideScalar(dt) : t1.set(0, 0, 0);
    this.was.copy(root.position);
    const pace = speed.length();
    const home = [this.leftFoot, this.rightFoot];
    const stepTime = pace > 0.15 ? 0.34 : 0.42;
    feet.forEach((foot, i) => {
      const ideal = t2.copy(home[i]).applyMatrix4(root.matrix);
      if (snap || pace > 4) {
        foot.at.copy(ideal);
        foot.yaw = yaw;
        foot.t = 1;
        foot.lift = 0;
        return;
      }
      const other = feet[1 - i];
      let twist = yaw - foot.yaw;
      twist -= 2 * PI * Math.round(twist / (2 * PI));
      const far = hypot(ideal.x - foot.at.x, ideal.z - foot.at.z);
      const reach = pace > 0.15 ? 0.1 : 0.06;
      if (foot.t >= 1 && other.t >= 0.92 && (far > reach || abs(twist) > 0.45)) {
        // The foot that is further behind goes first.
        const o = t3.copy(home[1 - i]).applyMatrix4(root.matrix);
        if (far + abs(twist) * 0.1 >= hypot(o.x - other.at.x, o.z - other.at.z) - 0.01) {
          foot.t = 0;
          foot.from.copy(foot.at);
          foot.yawFrom = foot.yaw;
          foot.yawTo = foot.yaw + twist;
        }
      }
      if (foot.t < 1) {
        foot.t = min(1, foot.t + dt / stepTime);
        foot.to.copy(ideal).addScaledVector(speed, stepTime * (0.95 - foot.t * 0.45));
        const s = smooth(foot.t);
        foot.at.lerpVectors(foot.from, foot.to, s);
        foot.yaw = foot.yawFrom + (foot.yawTo - foot.yawFrom) * s;
        foot.lift = sin(PI * foot.t ** 0.85) * (0.035 + min(0.05, far * 0.2));
      } else foot.lift = 0;
    });
    // Body weight moves over the standing foot.
    const swing = feet[0].t < 1 ? -1 : feet[1].t < 1 ? 1 : 0;
    this.stance = swing * -0.026;
    this.stepping = swing;
    this.pace = pace / scale;
  }

  update(time, gait = null) {
    const { springs, root, rig } = this;
    let dt = this.last === null ? 0 : time - this.last;
    const snap = this.last === null || dt > 0.6 || dt < 0;
    this.last = time;
    dt = min(dt, 0.1);
    // Street walkers already have foot targets sampled along their route.
    if (gait) root.updateMatrix();
    else if (!this.seated) this.walk(dt, snap);
    const greeting = this.greet(time);
    const slow = time * 0.7 + this.phase;
    const breath = sin(time * 1.55 + this.phase * 2);
    const idle = 0.6 * sin(slow) + 0.4 * sin(slow * 0.43 + 1);

    // Reaching with one hand turns the chest, and the hips shift to balance it.
    const reach = this.right.z - this.left.z;
    const high = max(0, this.left.y - 1.3) - max(0, this.right.y - 1.3);
    const forward = max(0, (this.left.z + this.right.z) / 2 - 0.34);
    const goal = gait ? [this.shift, this.hip, this.sway, this.lean, this.turn, this.tilt, this.cock] : [
      this.shift + (this.seated ? 0 : 0.011 * idle - (this.stance || 0) * -1),
      this.hip,
      this.sway - forward * 0.12 - this.lean * 0.1,
      this.lean + forward * 0.3,
      this.turn + 0.55 * reach + (this.stepping || 0) * 0.05 * min(1, (this.pace || 0) * 2),
      this.tilt + 0.02 * idle + high * 0.22,
      this.cock,
    ];

    // Eyes and head aim at one point. The eyes get there first.
    const headY = this.hip - hipAt + rig.neck[1] + 0.1;
    const aim = t1.subVectors(this.look, t2.set(0, headY, 0.05 + this.lean * 0.4));
    const yaw = Math.atan2(aim.x, aim.z);
    const pitch = Math.atan2(-aim.y, hypot(aim.x, aim.z));
    const mood = this.feel(time, greeting);
    const flick = sin(floorTo(time * 0.9 + this.phase) * 12.9) * 0.05;
    const head = [max(-1.15, min(1.15, yaw * 0.82)), max(-0.5, min(0.42, pitch * 0.6)), this.cock + 0.03 * idle];

    if (snap) {
      springs.body.snap(goal);
      springs.head.snap(head);
      springs.eyes.snap([0, 0]);
      springs.left.snap(this.left.toArray());
      springs.right.snap(this.right.toArray());
      springs.tail.snap([0, 0]);
      springs.mood.snap(mood);
      this.turns[0].setFromEuler(this.leftTurn);
      this.turns[1].setFromEuler(this.rightTurn);
      this.fingers.left.snap(this.grips.left);
      this.fingers.right.snap(this.grips.right);
    } else {
      springs.left.tune(2.6 * this.quick, 0.74);
      springs.right.tune(2.6 * this.quick, 0.74);
      const count = max(1, Math.ceil(dt / 0.008));
      const before = [springs.head.at[0] + springs.body.at[4], springs.body.at[3] + springs.head.at[1], springs.body.at[1]];
      const goalLeft = this.left.toArray();
      const goalRight = this.right.toArray();
      for (let i = 0; i < count; i++) {
        const h = dt / count;
        springs.body.step(goal, h);
        springs.head.step(head, h);
        springs.left.step(goalLeft, h);
        springs.right.step(goalRight, h);
        springs.eyes.step([yaw - springs.head.at[0] + flick, pitch - springs.head.at[1] + flick * 0.4], h);
        springs.tail.step([0, 0], h);
        springs.mood.step(mood, h);
        this.fingers.left.step(this.grips.left, h);
        this.fingers.right.step(this.grips.right, h);
      }
      // Loose hair trails the head.
      springs.tail.speed[0] -= (springs.head.at[0] + springs.body.at[4] - before[0]) * 7;
      springs.tail.speed[1] -= (springs.body.at[3] + springs.head.at[1] - before[1]) * 7 + (springs.body.at[1] - before[2]) * 9;
      const blend = 1 - Math.exp(-dt * 13 * this.quick);
      this.turns[0].slerp(turnOf(this.leftTurn), blend);
      this.turns[1].slerp(turnOf(this.rightTurn), blend);
    }

    // A planted foot needs the pelvis at this step's position, without spring lag.
    const [bx, by, bz, lean, turn, tilt] = gait ? goal : springs.body.at;
    const [hy, hp, hr] = springs.head.at;
    const legReach = this.thigh + this.shin - 0.006;
    const inverse = spare.copy(root.matrix).invert();
    const ankles = this.feet.map((foot, i) => {
      if (this.seated) return (i ? this.rightFoot : this.leftFoot).clone().add(t1.set(0, rig.ankle, 0));
      const p = foot.at.clone().applyMatrix4(inverse);
      p.y = rig.ankle + foot.lift;
      return p;
    });
    // Knees keep a little bend, so the hips drop when the feet are apart.
    let hipY = by;
    if (!this.seated) {
      for (const [i, s] of [[0, 1], [1, -1]]) {
        const a = ankles[i];
        const flat = hypot(a.x - bx - s * rig.leg, a.z - bz);
        hipY = min(hipY, a.y + Math.sqrt(max(0.05, legReach * legReach - flat * flat)));
      }
    }
    const bone = this.bone;
    const chain = (key, parent, x, y, z, rx, ry, rz, stretch) => {
      const m = bone(key).makeRotationFromEuler(euler.set(rx, ry, rz)).setPosition(x, y, z);
      if (stretch) m.scale(stretch);
      if (parent) m.premultiply(parent);
      return m;
    };
    const sit = this.seated ? 0.25 : 0.3;
    const pelvis = gait ? gait.pelvis : turn * 0.35;
    const hips = chain('hips', null, bx, hipY, bz, lean * sit, pelvis, -tilt * 0.5);
    const spine = chain('spine', hips, 0, spineAt - hipAt, 0, lean * 0.36, turn * 0.68 - pelvis, tilt * 0.7);
    const swell = t3.set(1 + 0.006 * breath, 1 + 0.002 * breath, 1 + 0.016 * breath);
    const chest = chain('chest', spine, 0, chestAt - spineAt, -0.01, lean * 0.34, turn * 0.32, tilt * 0.5, swell);
    const neck = chain('neck', chest, 0, neckAt - chestAt, -0.005, hp * 0.35 - lean * 0.35, hy * 0.35 - turn * 0.2, hr * 0.4 - tilt * 0.4);
    const skull = chain('head', neck, 0, rig.neck[1] - neckAt, rig.neck[2] + 0.015, hp * 0.65 - lean * 0.3, hy * 0.65 - turn * 0.3, hr * 0.6 - tilt * 0.3);
    chain('tail', skull, 0, 0.12, -0.06, clamp(springs.tail.at[1], 0.5), 0, clamp(-springs.tail.at[0] * 0.8, 0.6));
    const [ex, ey] = springs.eyes.at;
    const [smile, lift, joy, open] = springs.mood.at;
    // The iris slides over the eye, and the lids follow a look down.
    const gazeDown = clamp(ey, 0.42);
    const { mood: drawn, cheer } = this.face;
    drawn.value.set(max(this.blink(time), max(0, gazeDown) * 0.95), clamp(ex, 0.42) * 0.0125, -gazeDown * 0.0105, max(0, open));
    cheer.value.set(max(0, smile), lift, min(1, max(0, joy)));

    const grip = library.grip;
    for (const [i, side, s, hand, spring] of [[0, 'L', 1, this.leftHand, springs.left], [1, 'R', -1, this.rightHand, springs.right]]) {
      const q = this.turns[i];
      const target = t1.fromArray(spring.at);
      // The collarbone gives a little when a hand goes up or far out.
      const from = t2.set(s * this.shoulder.x, this.shoulder.y - chestAt + 0.004 * breath, this.shoulder.z + 0.01);
      from.y += clamp(max(0, target.y - 1.32) * 0.16, 0.045);
      from.z += clamp(max(0, target.z - 0.38) * 0.22, 0.04);
      from.applyMatrix4(chest);
      const palm = new V(0, 0, 1).applyQuaternion(q);
      const wrist = new V().copy(target).addScaledVector(palm, -grip);
      const raised = smooth((wrist.y - from.y + 0.15) / 0.4);
      // The elbow hangs down and out, then swings to where the wrist is most at ease.
      const heel = new V(0, -1, 0).applyQuaternion(q);
      const pole = new V(s * (0.5 + 0.45 * raised), -1 + 0.2 * raised, -0.42 + 0.3 * raised);
      const { joint, bend } = solve(from, wrist, this.upper, this.fore, pole);
      const ease = comfort(from, joint, bend, wrist, q, s);
      this.elbows[i] = snap ? ease : this.elbows[i] + (ease - this.elbows[i]) * (1 - Math.exp(-dt * 7 * this.quick));
      swivel(from, joint, bend, wrist, this.elbows[i]);
      const along = new V().subVectors(joint, from).normalize();
      limbFrame(bone(`arm${side}`), from, along, bend);
      // The shoulder swings without twisting, so sleeves stay smooth there.
      facing.setFromRotationMatrix(spare.extractRotation(chest));
      const rest = t3.set(this.armDown.x * s, this.armDown.y, this.armDown.z).applyQuaternion(facing);
      bone(`swing${side}`).makeRotationFromQuaternion(arc.setFromUnitVectors(rest, along).multiply(facing)).setPosition(from);
      const middle = along.clone();
      along.subVectors(wrist, joint).normalize();
      limbFrame(bone(`fore${side}`), joint, along, bend);
      limbFrame(bone(`elbow${side}`), joint, middle.add(along).normalize(), bend);
      // The forearm turns with the hand, more and more towards the wrist.
      limbFrame(bone(`turn${side}`), joint, along, heel.addScaledVector(bend, 0.2));
      hand.position.copy(wrist).addScaledVector(palm, grip);
      hand.quaternion.copy(q);
      if (s < 0) {
        const wide = max(0.0001, this.prop);
        bone('prop').compose(hand.position, q, t3.set(wide, wide, wide));
      }
      this.curl(side, s, this.fingers[i ? 'right' : 'left'].at, bone(`hand${side}`).compose(hand.position, q, one));
    }
    for (const [i, side, s] of [[0, 'L', 1], [1, 'R', -1]]) {
      const from = new V(s * rig.leg, 0, 0).applyMatrix4(hips);
      const foot = this.feet[i];
      const toeOut = this.seated ? 0 : foot.yaw - root.rotation.y;
      const ankle = ankles[i];
      const pole = new V(s * 0.12 + sin(toeOut) * 0.7, 0.05, 1);
      const { joint, bend } = solve(from, ankle, this.thigh, this.shin, pole);
      const along = new V().subVectors(joint, from).normalize();
      limbFrame(bone(`thigh${side}`), from, along, bend);
      along.subVectors(ankle, joint).normalize();
      limbFrame(bone(`shin${side}`), joint, along, bend);
      // Heel leaves first, toes land last.
      const roll = foot.roll ?? (foot.t < 1 ? 0.5 * sin(PI * 2 * foot.t) * min(1, foot.lift * 18) : 0);
      bone(`foot${side}`).makeRotationFromEuler(euler.set(roll, toeOut + s * (gait?.toeOut ?? 0.13), 0)).setPosition(ankle);
    }
  }

  curl(side, s, at, hand) {
    const { index, rest, thumb } = library.fingers;
    for (const [part, joints, k] of [['index', index, 0], ['rest', rest, 3]]) {
      let parent = hand;
      for (let i = 0; i < 3; i++) {
        const [x, y, z] = joints[i];
        const [px, py, pz] = i ? joints[i - 1] : [0, 0, 0];
        const m = this.bone(`${part}${i + 1}${side}`).makeRotationY(-s * at[k + i]);
        m.setPosition((x - px) * s, y - py, z - pz).premultiply(parent);
        parent = m;
      }
    }
    // The thumb reaches for its spot with two joints, bending outwards.
    const [base, knuckle, tip] = thumb.map((p) => new V(...p));
    const target = new V(at[6], at[7], at[8]);
    const { joint } = solve(base, target, base.distanceTo(knuckle), knuckle.distanceTo(tip), new V(-0.4, 1, 0.2));
    const first = this.bone(`thumb1${side}`);
    const second = this.bone(`thumb2${side}`);
    swing(first, base, knuckle.clone().sub(base), joint.clone().sub(base), s).premultiply(hand);
    swing(second, joint, tip.clone().sub(knuckle), target.sub(joint), s).premultiply(hand);
  }

  // Every few seconds, and sometimes twice.
  blink(time) {
    const length = 3.1 + (this.phase % 1.7);
    const beat = (time + this.phase * 3) / length;
    const t = (beat % 1) * length;
    const twice = Math.floor(beat) % 3 === 1 && t > 0.24 ? t - 0.24 : t;
    return twice < 0.18 ? sin((PI * twice) / 0.18) ** 0.7 : 0;
  }

  // Someone at the window gets a look and a smile, now and then.
  greet(time) {
    const { guest } = this.room;
    if (!guest) {
      this.met = null;
      return 0;
    }
    this.met ??= time;
    const at = this.from(guest.x, guest.y, guest.z, t3);
    if (at.z < 0.35 * abs(at.x)) return 0;
    const t = (time - this.met - 0.5 - (this.phase % 1.3)) % (10 + (this.phase % 4));
    const share = during(t, 0, 0.35, 2.3, 2.9);
    this.look.lerp(at, share);
    return share;
  }
  // Small changes of heart: a private smile, a raised brow, a word or two.
  feel(time, greeting) {
    const slow = (time * 0.11 + this.phase) % 1;
    const amused = max(during(slow, 0.1, 0.16, 0.34, 0.42), this.smile);
    const smile = max(amused * 0.55, greeting);
    const joy = greeting * during((time - (this.met || 0) + this.phase) % 5, 1.2, 1.35, 2.2, 2.35);
    const words = this.talk * max(0, sin(time * 11) * 0.5 + sin(time * 7.3 + 1) * 0.4 + 0.15);
    return [smile, 0.55 * greeting + 0.4 * amused * sin(time * 0.7), joy > 0.5 ? 1 : 0, max(words * 0.6, this.rig.paint.mouth[3] * (0.35 * amused + 0.75 * greeting))];
  }

  // Called once the root has its place in the room.
  settle() {
    const world = this.root.matrixWorld;
    this.skin.forEach((matrix, i) => matrix.multiplyMatrices(world, this.pose[i]).multiply(this.inverse[i]));
  }
}

const floorTo = (x) => Math.floor(x);
const clamp = (x, limit) => max(-limit, min(limit, x));
const quaternion = new THREE.Quaternion();
const turnOf = (e) => quaternion.setFromEuler(e);

// A joint turned from one direction to another. Right hands mirror the left.
function swing(out, at, from, to, s) {
  arc.setFromUnitVectors(from.normalize(), to.normalize());
  arc.y *= s;
  arc.z *= s;
  return out.makeRotationFromQuaternion(arc).setPosition(at.x * s, at.y, at.z);
}

// Swings an elbow round the line from shoulder to wrist.
const axis = new V();
function swivel(from, joint, bend, wrist, angle) {
  axis.subVectors(wrist, from).normalize();
  bend.applyAxisAngle(axis, angle);
  joint.sub(from).applyAxisAngle(axis, angle).add(from);
}

// How far to swing the elbow so that the wrist bends least. Straying from the
// usual place, rising past the shoulder and cutting through the ribs all cost a little.
const [c1, c2, c3, c4, c5, heel] = Array.from({ length: 6 }, () => new V());
const undo = new THREE.Quaternion();
function comfort(from, joint, bend, wrist, q, s) {
  axis.subVectors(wrist, from).normalize();
  c2.subVectors(joint, from);
  undo.copy(q).invert();
  heel.set(0, -1, 0).applyQuaternion(q);
  const cost = (angle) => {
    c3.copy(c2).applyAxisAngle(axis, angle).add(from);
    c1.subVectors(wrist, c3).normalize().applyQuaternion(undo);
    const flex = Math.atan2(c1.x, c1.z);
    const side = Math.asin(clamp(c1.y, 1));
    // The forearm can only turn so far from where the elbow points.
    c4.subVectors(wrist, c3).normalize();
    c1.copy(bend).applyAxisAngle(axis, angle);
    c1.addScaledVector(c4, -c1.dot(c4)).normalize();
    const turned = Math.acos(clamp(c1.dot(c5.copy(heel).addScaledVector(c4, -heel.dot(c4)).normalize()), 1));
    const strain = max(0, abs(flex) - 1.05) + max(0, abs(side) - 0.65);
    const high = max(0, c3.y - max(from.y - 0.17, wrist.y - 0.22));
    const inside = max(0, from.x * s - 0.01 - c3.x * s) * (c3.z < 0.2 ? 1 : 0.4);
    return flex * flex + side * side * 3 + turned * turned * 0.2 + angle * angle * 0.4 + high * high * 150 + inside * inside * 220 + strain * strain * 8;
  };
  let best = 0;
  let least = Infinity;
  const step = 0.16;
  for (let i = -11; i <= 11; i++) {
    const value = cost(i * step);
    if (value < least) [least, best] = [value, i * step];
  }
  const [a, b] = [cost(best - step), cost(best + step)];
  return best + clamp((0.5 * step * (a - b)) / (a + b - 2 * least || 1), step / 2);
}

// Two-bone reach. The end point is pulled in when it is too far away.
function solve(from, target, a, b, pole) {
  const along = new V().subVectors(target, from);
  const reach = min(max(along.length(), abs(a - b) + 0.02), a + b - 0.003);
  along.normalize();
  target.copy(from).addScaledVector(along, reach);
  const near = (reach * reach + a * a - b * b) / (2 * reach);
  const out = Math.sqrt(max(0, a * a - near * near));
  const bend = pole.addScaledVector(along, -pole.dot(along)).normalize();
  const joint = new V().copy(from).addScaledVector(along, near).addScaledVector(bend, out);
  return { joint, bend };
}

export function cast(r, name, x, z, facing, act, options) {
  const person = new Person(r, x, z, facing, name, options);
  r.actions.push((time) => {
    act?.(person, time);
    person.update(time);
  });
  return person;
}

// Timing helpers for loops.
export const smooth = (x) => {
  const t = min(1, max(0, x));
  return t * t * (3 - 2 * t);
};
// Rises to 1 between a and b, and returns to 0 between c and d.
export const during = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
// Keyframes: [time, ...values], eased from one to the next.
export function track(t, keys) {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const [from, to] = [keys[i], keys[i + 1]];
  const s = smooth((t - from[0]) / (to[0] - from[0]));
  return from.slice(1).map((value, j) => value + (to[j + 1] - value) * s);
}
