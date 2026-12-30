import * as THREE from 'three';
import { buildStreet, loadStreet, radius, shops, step, windows } from './street.js';
import { coverRooms } from './rooms.js';
import { climate, glide, power, times } from './skies.js';
import { drips, landscape, rainLayer } from './weather.js';
import { breeze, gale } from './wind.js';

const hero = document.querySelector('#hero');
const canvas = hero.querySelector('.hero-block');
const context = canvas.getContext('webgl2', { antialias: true });
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');
const portrait = matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)');
const wrap = (value) => THREE.MathUtils.euclideanModulo(value, shops.length);

if (context) {
  loadStreet(hero.clientWidth / hero.clientHeight < 0.65)
    .then(async assets => {
      await new Promise(resolve => {
        const observer = new IntersectionObserver(entries => {
          if (entries.at(-1).intersectionRatio <= 0) return;
          observer.disconnect();
          resolve();
        }, { threshold: Number.EPSILON });
        observer.observe(hero);
      });
      return init(assets);
    })
    .catch((error) => console.warn('Using the street illustration', error));
}

async function init(assets) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 85);
  camera.layers.enable(1);
  const light = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.position.set(-6, 9, 4);
  scene.add(light, sun);
  const air = climate();
  const { populate, reveal, animals, walkers, trees, targets, rooms, lights, lit, circuits, places, foliage, pavement } = await buildStreet(
    scene,
    assets,
    air,
  );
  let needsCover = true;
  let reflectionOnly = true;
  const draw = landscape(scene, assets.valley, assets.clouds, air);
  const setDrips = drips(scene, air, places);
  const size = new THREE.Vector2();
  const setRain = rainLayer(hero.querySelector('.hero-rain'));
  await renderer.compileAsync(scene, camera);
  const controls = hero.querySelector('.street-controls');
  const button = (name) => controls.querySelector('[data-action="' + name + '"]');
  const copy = hero.querySelector('.hero-copy');
  const poster = hero.querySelector('.hero-poster');
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  // The orbit is measured in shops. Only the label wraps at the end of the block.
  let orbit = 0;
  let destination = 0;
  // Levels: the street, one shop, and right up against its window.
  let level = 0;
  let focus = 0,
    inside = 0;
  // A change of time or weather takes a few seconds, like a time-lapse.
  const time = glide(3);
  const rain = glide(2.8);
  // The street stays wet for a while, and a rainbow may follow the rain.
  let wet = 1,
    dripping = 1,
    rainbow = 0;
  let current, drag, frame, lastTime;
  // Where the visitor leans, from -1 to 1. It shifts the eye, so the rooms show their depth.
  const lean = new THREE.Vector2();
  const leanGoal = new THREE.Vector2();
  const detail = new THREE.Vector3(0, 0, 1);
  const detailGoal = detail.clone();
  let pinch;
  // A phone shows part of a window at a time, so start where someone is working.
  const working = [0.95, 1, 1, 0.1, 0.95, 0.1, 0.3, 0.3];
  function faceStaff() {
    const x = level === 2 && portrait.matches ? working[wrap(Math.round(destination))] : 0;
    leanGoal.set(x, 0);
  }

  let settled = false,
    onScreen = false,
    clock = 0;

  let started = false;
  function render(now) {
    if (needsCover) {
      coverRooms(renderer, scene, rooms, lights);
      needsCover = false;
      frame = requestAnimationFrame(render);
      return;
    }
    // At rest, aim for 60 fps, or 30 on touch screens to spare the battery.
    // Use every frame for camera movement.
    if (settled && now - lastTime < (touch.matches ? 31 : 15.5)) {
      frame = requestAnimationFrame(render);
      return;
    }
    const still = settled;
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    function ease(value, goal, speed) {
      const next = THREE.MathUtils.damp(value, goal, speed, dt);
      return reduced.matches || Math.abs(next - goal) < 0.0005 ? goal : next;
    }
    // Step back from the window before walking to the next shop.
    const arrived = Math.abs(orbit - destination) < 0.04;
    inside = ease(inside, Number(level === 2 && arrived), 5.5);
    if (inside < 0.45 || arrived) orbit = ease(orbit, destination, drag ? 32 : 6.5);
    focus = ease(focus, Number(level > 0), 6.5);
    lean.set(ease(lean.x, leanGoal.x, 5), ease(lean.y, leanGoal.y, 5));
    for (const axis of ['x', 'y', 'z']) detail[axis] = ease(detail[axis], detailGoal[axis], 22);
    changeSky(dt);
    const growing = reveal(dt, reduced.matches);
    const index = wrap(Math.round(orbit));
    if (current !== index) {
      current = index;
      controls.querySelector('.shop-name').textContent = shops[index].name;
      canvas.setAttribute('aria-valuenow', index + 1);
      canvas.setAttribute('aria-valuetext', shops[index].name);
    }

    const mobile = portrait.matches;
    const aspect = camera.aspect;
    const view = windows[index];
    const near = inside * inside * (3 - 2 * inside);
    const blend = THREE.MathUtils.lerp;
    const mix = (street, shop, room) => blend(blend(street, shop, focus), room, near);
    const offset = mix(mobile ? 0.09 : 0.193, 0.045 + lean.x * 0.13, 0);
    const heading = orbit * step - offset;
    const distance = mix(14, 10.5, 1.95);
    const windowHeight = THREE.MathUtils.clamp((view.width + 0.35) / aspect, 2.15, 2.75);
    const height = mix(
      mobile ? Math.max(12.9, 8.8 / aspect) : Math.max(8.5, 17.6 / aspect),
      Math.max(7.45, 7.85 / aspect),
      windowHeight,
    );
    const width = height * aspect;
    const eye = mix(2.69, 2.18 + lean.y * 0.3, 1.82 + lean.y * 0.24);
    const anchor = mix(mobile ? 0.666 : 0.515, 0.49, 0.46 - 0.42 / windowHeight);
    // Narrow screens also travel along the window, because it doesn't fit all at once.
    const target = near * (view.x + lean.x * Math.max(0, (view.width - width) / 2));
    const pan = target + near * lean.x * (mobile ? 0.3 : 1.15);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / (2 * distance)));
    camera.position.set(
      (radius + distance) * Math.sin(heading) + pan * Math.cos(heading),
      eye,
      (radius + distance) * Math.cos(heading) - pan * Math.sin(heading),
    );
    camera.rotation.y = heading;
    camera.updateProjectionMatrix();
    // Shift the optical centre without tilting the verticals of the shopfronts.
    camera.projectionMatrix.elements[8] =
      -2 * (mix(mobile ? 0 : 0.22, 0, 0) - (radius * Math.sin(offset) + target - pan) / width);
    camera.projectionMatrix.elements[9] = 2 * (anchor - (eye - 2.28) / height) - 1;
    if (detail.z > 1) {
      const projection = camera.projectionMatrix.elements;
      const scale = 1 + near * (detail.z - 1);
      projection[0] *= scale;
      projection[5] *= scale;
      projection[8] = projection[8] * scale - near * detail.x;
      projection[9] = projection[9] * scale - near * detail.y;
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    if (!reduced.matches) clock += dt;
    if (!reduced.matches) breeze.value += dt * gale.value;
    for (const room of rooms) {
      room.look(camera, 24);
      if (room.group.visible && !(reduced.matches && still)) room.animate(clock + 1);
    }
    // Whoever works here notices you at the window.
    rooms.forEach((room, i) => {
      room.guest = i === index && inside > 0.7 ? room.uniforms.eye.value : null;
    });
    // Nobody walks between you and the glass.
    walkers.look(camera, inside > 0.12 || !walkers.arrival.value);
    if (walkers.arrival.value && !(reduced.matches && still)) walkers.animate(clock + 1, heading, reduced.matches);
    animals(clock, dt, reduced.matches);
    for (const item of trees) item.rotation.y = heading;
    draw(renderer, camera, 0.4 * Math.sin(heading + 0.19), mobile ? focus : 1, !still, reflectionOnly);
    if (reflectionOnly) {
      reflectionOnly = false;
      settled = true;
      frame = requestAnimationFrame(render);
      return;
    }
    renderer.getSize(size);
    setRain(air.falling.value, clock, size.x, size.y);
    if (canvas.hidden && !context.isContextLost()) {
      canvas.hidden = controls.hidden = false;
      if (!started && !reduced.matches && poster.naturalWidth && canvas.animate) {
        const blendIn = canvas.animate({ opacity: [0, 1] }, { duration: 420, easing: 'ease-out' });
        blendIn.onfinish = () => {
          if (!canvas.hidden) poster.hidden = true;
        };
      } else {
        poster.hidden = true;
      }
      if (!started) {
        started = true;
        requestAnimationFrame(() => populate(schedule));
      }
    }
    frame = null;
    settled =
      !growing && orbit === destination &&
      focus === Number(level > 0) &&
      inside === Number(level === 2) &&
      time.resting &&
      rain.resting &&
      lean.equals(leanGoal) && detail.equals(detailGoal);
    if (!settled || !reduced.matches) frame = requestAnimationFrame(render);
  }

  // Work out the light for this moment and hand it to everything on the street.
  function changeSky(dt) {
    if (reduced.matches) {
      time.jump(time.goal);
      rain.jump(rain.goal);
    } else {
      time.step(dt);
      rain.step(dt);
    }
    air.set(time.value, rain.value);
    // Mori's cat crosses the tiles just before the downpour. Turn to face
    // the return trip under the eaves, even if the rain is interrupted.
    const cat = air.shelter.value;
    cat.x = THREE.MathUtils.smoothstep(rain.value, 0.32, 0.62);
    const turn = rain.goal ? THREE.MathUtils.smoothstep(rain.value, 0.62, 0.78)
      : THREE.MathUtils.smoothstep(rain.value, 0.15, 0.32);
    cat.y = reduced.matches ? turn : THREE.MathUtils.damp(cat.y, turn, 17, dt);
    const pouring = air.falling.value;
    // Water gathers quickly and dries slowly.
    const ease = THREE.MathUtils.damp;
    wet = reduced.matches ? 0.55 + 0.45 * pouring : pouring > wet ? ease(wet, pouring, 0.5, dt) : ease(wet, Math.max(pouring, 0.3), 0.07, dt);
    dripping = pouring > dripping ? ease(dripping, pouring, 0.7, dt) : ease(dripping, 0, 0.16, dt);
    const sunny = Math.max(0, 1 - air.dark.value * 2);
    const clearing = rain.goal === 0 && rain.value > 0.02 && rain.value < 0.75;
    rainbow = clearing ? ease(rainbow, 1, 0.6, dt) : ease(rainbow, 0, rain.goal ? 1.5 : 0.09, dt);
    if (!clearing && rainbow < 0.01) rainbow = 0;
    if (!pouring && dripping < 0.02) dripping = 0;
    air.wet.value = wet;
    air.rainbow.value = reduced.matches ? 0 : rainbow * sunny;
    gale.value = 1 + 0.75 * air.cover.value;
    setDrips(reduced.matches ? 0 : dripping);

    const above = air.above.value,
      key = air.key.value;
    light.color.setRGB(above.r * 1.77, above.g * 1.9, above.b * 1.82);
    light.groundColor.setRGB(above.r * 0.4 + key.r * 1.9, above.r * 0.28 + key.g * 1.2, above.r * 0.22 + key.b * 1.0);
    sun.color.setRGB(key.r * 1.86, key.g * 1.82, key.b * 1.98);
    light.intensity = sun.intensity = 1;
    for (const material of lit) material.color.copy(air.front.value);
    foliage.color.copy(air.leaf.value);
    pavement.color.copy(air.stone.value).multiplyScalar(1.12 - 0.12 * wet);
    const warm = (air.warm.value - 0.78) / 0.22;
    circuits.forEach((circuit, index) => {
      const on = power(air.lamps.value, index);
      circuit.power.value = on;
      // Switched off, paper and glass go pale.
      circuit.lamp.color.setRGB(0.62 + 0.38 * on, 0.85 + 0.15 * on, 1.7 - 0.7 * on);
      circuit.halo.opacity = on * (0.55 + warm * 0.34);
      circuit.pool.opacity = on * (0.45 + warm * 0.32);
      circuit.halo.visible = circuit.pool.visible = on > 0.004;
    });
  }

  function schedule() {
    settled = false;
    if (onScreen && !document.hidden && !frame && !context.isContextLost()) frame = requestAnimationFrame(render);
  }
  function visibilityChanged() {
    if (onScreen && !document.hidden) {
      schedule();
    } else {
      cancelAnimationFrame(frame);
      frame = null;
      lastTime = undefined;
    }
  }
  function move(delta) {
    detailGoal.set(0, 0, 1);
    destination = Math.round(destination) + delta;
    if (delta && portrait.matches) faceStaff();
    schedule();
  }
  function zoom(value) {
    detailGoal.set(0, 0, 1);
    level = value;
    const close = level > 0;
    if (close) destination = Math.round(destination);
    faceStaff();
    hero.classList.toggle('is-close', close);
    hero.classList.toggle('is-inside', level === 2);
    copy.inert = close;
    for (const name of ['zoom', 'expand']) button(name).setAttribute('aria-pressed', close);
    const hint = ['Look closer', 'Look inside', 'Step back'][level];
    button('zoom').title = hint;
    button('expand').title = close ? 'Back to overview' : 'Look closer';
    button('expand').setAttribute('aria-label', button('expand').title);
    controls.querySelector('.street-hint').textContent = close ? hint : 'Drag to explore';
    schedule();
  }
  const nextLevel = () => (level === 2 ? 1 : level + 1);
  function setWeather(value) {
    button('rain').setAttribute('aria-pressed', value);
    rain.aim(Number(value));
    schedule();
  }
  button('rain').onclick = () => setWeather(!rain.goal);
  // The clock only goes forward: evening, night, day, and evening again.
  button('time').onclick = () => {
    time.aim(time.goal + 1);
    showTime();
    schedule();
  };
  function showTime() {
    const now = times[time.goal % times.length];
    const next = times[(time.goal + 1) % times.length];
    button('time').dataset.time = hero.dataset.sky = now;
    button('time').title = 'Change to ' + next;
    button('time').setAttribute('aria-label', 'Time: ' + now + '. Change to ' + next);
  }
  button('prev').onclick = () => move(-1);
  button('next').onclick = () => move(1);
  button('zoom').onclick = () => zoom(nextLevel());
  button('expand').onclick = () => zoom(level ? 0 : 1);

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(targets, false)[0]?.object.userData.index;
  }
  // Pinch into a window, then magnify around the fingers.
  function span(a, b) {
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  function midpoint(a, b) {
    const rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      (a.clientX + b.clientX - 2 * rect.left) / rect.width - 1,
      1 - (a.clientY + b.clientY - 2 * rect.top) / rect.height,
    );
  }
  canvas.addEventListener('touchstart', event => {
    if (event.targetTouches.length < 2) return;
    if (event.cancelable) event.preventDefault();
    drag = null;
    if (event.targetTouches.length !== 2) {
      pinch = null;
      return;
    }
    const [a, b] = event.targetTouches;
    pinch = { distance: Math.max(1, span(a, b)), center: midpoint(a, b), start: detailGoal.clone(), level };
  }, { passive: false });
  canvas.addEventListener('touchmove', event => {
    if (!pinch || event.targetTouches.length !== 2) return;
    if (event.cancelable) event.preventDefault();
    const [a, b] = event.targetTouches;
    const ratio = span(a, b) / pinch.distance;
    const entering = pinch.level < 2;
    if (entering && level < 2) {
      if (ratio < 0.8 && level === 1) {
        zoom(0);
        pinch = null;
      } else if (ratio > 1.18) {
        destination = Math.round(orbit);
        zoom(2);
      }
      return;
    }
    const { start, center } = pinch;
    const requested = start.z * ratio;
    if (requested < 0.8) {
      zoom(0);
      pinch = null;
      return;
    }
    const scale = THREE.MathUtils.clamp(entering ? ratio / 1.75 : requested, 1, 2.5);
    const point = midpoint(a, b);
    const shift = axis => THREE.MathUtils.clamp(
      point[axis] - (center[axis] - start[axis]) * scale / start.z, 1 - scale, scale - 1,
    );
    detailGoal.set(shift('x'), shift('y'), scale);
    schedule();
  }, { passive: false });
  const endPinch = () => { pinch = null; };
  canvas.addEventListener('touchend', endPinch);
  canvas.addEventListener('touchcancel', endPinch);
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, start: orbit, lean: leanGoal.x, moved: false };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' && level && !reduced.matches && (!drag || level === 2)) {
      leanGoal.set(
        THREE.MathUtils.clamp((event.clientX / canvas.clientWidth) * 2 - 1, -1, 1),
        THREE.MathUtils.clamp(1 - ((event.clientY - canvas.getBoundingClientRect().top) / canvas.clientHeight) * 2, -1, 1),
      );
      schedule();
    }
    if (!drag && event.pointerType === 'mouse') {
      canvas.classList.toggle('on-shop', level === 2 || pick(event) != null);
      return;
    }
    if (drag?.id !== event.pointerId) return;
    const delta = drag.x - event.clientX;
    if (Math.abs(delta) > 4) drag.moved = true;
    if (!drag.moved) return;
    if (level === 2) {
      // Dragging at the window looks around the room and leaves the street in place.
      if (event.pointerType !== 'mouse' || reduced.matches) {
        leanGoal.x = THREE.MathUtils.clamp(drag.lean + (delta / canvas.clientWidth) * 2.4, -1, 1);
        schedule();
      }
      return;
    }
    const scale = canvas.clientWidth * (portrait.matches ? 0.63 : 0.39);
    const t = event.timeStamp;
    const next = drag.start + delta / scale;
    if (drag.time && t > drag.time) {
      drag.speed = (next - destination) / (t - drag.time);
    }
    drag.time = t;
    destination = next;
    schedule();
  });
  canvas.addEventListener('pointerup', (event) => {
    if (drag?.id !== event.pointerId) return;
    if (level === 2) {
      if (!drag.moved) zoom(1);
    } else if (drag.moved) {
      // Let a flick coast, but keep deliberate placements between shops.
      if (!reduced.matches && event.timeStamp - drag.time < 60) {
        destination += THREE.MathUtils.clamp((drag.speed || 0) * 65, -0.45, 0.45);
      }
      if (Math.abs(destination - Math.round(destination)) < 0.11) destination = Math.round(destination);
    } else {
      const index = pick(event);
      if (index != null) {
        const half = shops.length / 2;
        destination = Math.round(orbit) + wrap(index - current + half) - half;
        zoom(level && index === current ? 2 : 1);
      } else if (level) zoom(0);
    }
    drag = null;
    schedule();
  });
  canvas.addEventListener('pointerleave', () => {
    if (level !== 1) return;
    leanGoal.set(0, 0);
    schedule();
  });
  canvas.addEventListener('lostpointercapture', () => {
    if (drag) {
      drag = null;
      move(0);
    }
  });
  canvas.addEventListener('keydown', (event) => {
    const active = wrap(Math.round(destination));
    const keys = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowDown: -1,
      Home: -active,
      End: shops.length - 1 - active,
    };
    if (Object.hasOwn(keys, event.key)) move(keys[event.key]);
    else if (['Enter', ' '].includes(event.key)) zoom(nextLevel());
    else return;
    event.preventDefault();
  });
  hero.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && level) zoom(level - 1);
  });
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    frame = null;
    poster.hidden = false;
    canvas.hidden = controls.hidden = true;
    zoom(0);
    pinch = null;
    drag = null;
    rain.jump(1);
    setWeather(true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    needsCover = reflectionOnly = true;
    schedule();
  });
  new ResizeObserver(() => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, 2000 / hero.clientWidth));
    renderer.setSize(hero.clientWidth, hero.clientHeight, false);
    camera.aspect = hero.clientWidth / hero.clientHeight;
    schedule();
  }).observe(hero);
  hero.querySelector('.nav-item[href="#hero"]').addEventListener('click', () => {
    destination = Math.round(orbit / shops.length) * shops.length;
    zoom(0);
  });
  reduced.addEventListener('change', () => {
    schedule();
  });
  new IntersectionObserver(entries => {
    onScreen = entries.at(-1).intersectionRatio > 0;
    visibilityChanged();
  }, { threshold: Number.EPSILON }).observe(hero);
  document.addEventListener('visibilitychange', visibilityChanged);
  time.jump(times.indexOf('night'));
  rain.jump(1);
  air.shelter.value.set(1, 1);
  showTime();
  setWeather(true);
}
