import { Object3D, Vector3 } from 'three';
import { CITY, HALF, PLACES, START, makeProps, placeNear, type Place } from '../data/city';
import { forwardSpeed, makeCar, stepCar, stepProps, type Input } from '../lib/car';
import { reduceMotion } from '../lib/motion';
import { engine, play } from '../ui/sound';
import { NEON, makeScene } from './city-scene';

const STEP = 1 / 120;
const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | 'boost' | 'jump'> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  Space: 'jump',
};

function readFound() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem('city-found') ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter((id) => PLACES.some((p) => p.id === id)) : []);
  } catch {
    return new Set<string>(); // Blocked or damaged storage only costs the visitor their score.
  }
}

/** The hidden game: drive around a city where every building is a project. */
export function startCity(root: HTMLElement) {
  const find = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#city-${id}`)!;
  const canvas = find<HTMLCanvasElement>('canvas');
  // Set up first, so the list still opens on computers without 3D.
  const list = find<HTMLDialogElement>('list');
  find('open-list').addEventListener('click', () => list.showModal());
  find('close-list').addEventListener('click', () => list.close());
  list.addEventListener('close', () => canvas.focus());

  const phone = window.matchMedia('(pointer: coarse)').matches;
  const props = makeProps();
  const view = makeScene(canvas, props, phone);
  const { renderer, scene, camera, sun } = view;

  let car = makeCar(START.x, START.z, START.heading);
  const held = new Set<string>();
  const stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0 };
  let driving = false;
  let near: Place | undefined;
  const found = readFound();

  // ---- Controls -----------------------------------------------------------------------------
  const busy = () => list.open || !driving;
  window.addEventListener('keydown', (event) => {
    if (busy() || event.ctrlKey || event.metaKey || event.altKey) return;
    // Keyboard users can still tab to the buttons and press them.
    const onControl = document.activeElement?.closest('a, button');
    const key = KEYS[event.code];
    if (key && !(onControl && key === 'jump')) {
      event.preventDefault();
      held.add(key);
    }
    if (event.code === 'KeyR') reset();
    if ((event.code === 'Enter' || event.code === 'KeyE') && !onControl && !event.repeat) {
      find('links').querySelector('a')?.click();
    }
  });
  window.addEventListener('keyup', (event) => held.delete(KEYS[event.code] ?? ''));
  window.addEventListener('blur', () => held.clear());

  const knob = find('stick');
  const showStick = () => {
    knob.hidden = stick.id < 0;
    knob.style.translate = `${stick.x - 56}px ${stick.y - 56}px`;
    (knob.firstElementChild as HTMLElement).style.translate = `${stick.dx * 36}px ${stick.dy * 36}px`;
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (busy() || event.pointerType === 'mouse' || stick.id >= 0) return;
    canvas.setPointerCapture(event.pointerId);
    Object.assign(stick, { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
    showStick();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== stick.id) return;
    const dx = (event.clientX - stick.x) / 55;
    const dy = (event.clientY - stick.y) / 55;
    const length = Math.max(1, Math.hypot(dx, dy));
    Object.assign(stick, { dx: dx / length, dy: dy / length });
    showStick();
  });
  const release = (event: PointerEvent) => {
    if (event.pointerId !== stick.id) return;
    Object.assign(stick, { id: -1, dx: 0, dy: 0 });
    showStick();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  for (const name of ['boost', 'jump']) {
    const button = find(name);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      held.add(name);
    });
    for (const end of ['pointerup', 'pointercancel']) button.addEventListener(end, () => held.delete(name));
  }

  function readInput(): Input {
    const has = (name: string) => Number(held.has(name));
    // A small push sideways should not cut the engine, so the stick steers and drives separately.
    const push = Math.abs(stick.dy) > 0.2 ? -Math.sign(stick.dy) * Math.min(1, Math.abs(stick.dy) * 1.6) : 0;
    const throttle = has('up') - has('down') || push || (stick.id >= 0 && Math.abs(stick.dx) > 0.4 ? 0.5 : 0);
    // Cars reverse the other way round, which feels wrong on a stick.
    const flip = stick.id >= 0 && throttle < 0 ? -1 : 1;
    return {
      throttle,
      steer: has('right') - has('left') || stick.dx * flip,
      boost: held.has('boost'),
      jump: held.has('jump'),
    };
  }

  function reset() {
    car = makeCar(START.x, START.z, START.heading);
    const fresh = makeProps();
    props.forEach((prop, i) => Object.assign(prop, fresh[i]));
    view.propMeshes.forEach((mesh) => mesh.rotation.set(0, 0, 0));
    yaw = START.heading;
  }
  find('reset').addEventListener('click', () => {
    reset();
    canvas.focus();
  });

  find('start').addEventListener('click', () => {
    find('intro').hidden = true;
    find('hud').hidden = false;
    driving = true;
    canvas.focus();
  });

  // ---- Finding places -----------------------------------------------------------------------
  const card = find('card');
  function showPlace(place: Place | undefined) {
    near = place;
    card.classList.toggle('is-up', Boolean(place));
    card.inert = !place;
    if (!place) return;
    card.style.setProperty('--accent', NEON[place.color]);
    find('name').textContent = place.name;
    find('tagline').textContent = place.tagline;
    find('links').replaceChildren(
      ...place.links.map(({ label, url }) => {
        const link = document.createElement('a');
        link.href = url;
        link.textContent = label;
        link.className =
          'press cursor-hover border-2 border-line bg-(--accent) px-4 py-2 font-mono text-sm font-bold text-black shadow-hard-sm';
        if (link.origin !== location.origin || url.endsWith('.pdf')) {
          link.target = '_blank';
          link.rel = 'noopener';
        }
        return link;
      }),
    );
    if (found.has(place.id)) return;
    found.add(place.id);
    showCount();
    burst(place.x, place.height, place.z);
    play('found');
    try {
      localStorage.setItem('city-found', JSON.stringify([...found]));
    } catch (error) {
      console.warn('Your score could not be saved:', error);
    }
  }
  function showCount() {
    find('count').textContent = `${found.size} / ${PLACES.length}`;
    if (found.size === PLACES.length) find('done').hidden = false;
  }
  showCount();
  find('done-close').addEventListener('click', () => {
    find('done').remove();
    canvas.focus();
  });

  const bits = Array.from({ length: view.confetti.count }, () => ({
    at: new Vector3(),
    speed: new Vector3(),
    spin: Math.random() * 6 - 3,
  }));
  let party = 0;
  const pose = new Object3D();
  function burst(x: number, y: number, z: number) {
    if (reduceMotion) return;
    party = 3;
    view.confetti.visible = true;
    for (const bit of bits) {
      bit.at.set(x, y, z);
      bit.speed.set(Math.random() * 30 - 15, Math.random() * 22 + 8, Math.random() * 30 - 15);
    }
  }
  function moveConfetti(dt: number) {
    if (party <= 0) return;
    party -= dt;
    view.confetti.visible = party > 0;
    bits.forEach((bit, i) => {
      bit.speed.y -= 26 * dt;
      bit.at.addScaledVector(bit.speed, dt);
      if (bit.at.y < 0.2) {
        bit.at.y = 0.2;
        bit.speed.set(0, 0, 0);
      }
      pose.position.copy(bit.at);
      pose.rotation.set(party * bit.spin * 2, party * bit.spin, 0);
      pose.scale.set(0.8, 0.8, 0.15).multiplyScalar(Math.min(1, party));
      pose.updateMatrix();
      view.confetti.setMatrixAt(i, pose.matrix);
    });
    view.confetti.instanceMatrix.needsUpdate = true;
  }

  // ---- Map ----------------------------------------------------------------------------------
  const map = find<HTMLCanvasElement>('map');
  const pen = map.getContext('2d')!;
  function drawMap() {
    const size = map.width;
    // The start looks along +z with +x on the left, so both axes are flipped to match the view.
    const at = (v: number) => size / 2 - (v / HALF) * (size / 2);
    pen.fillStyle = '#121212';
    pen.fillRect(0, 0, size, size);
    for (const place of PLACES) {
      const side = place.landmark ? 22 : 28;
      pen.fillStyle = found.has(place.id) ? NEON[place.color] : '#5c5c5c';
      pen.fillRect(at(place.x) - side / 2, at(place.z) - side / 2, side, side);
    }
    pen.save();
    pen.translate(at(car.x), at(car.z));
    pen.rotate(-car.heading);
    pen.fillStyle = '#ffffff';
    pen.strokeStyle = '#000000';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(0, -20);
    pen.lineTo(14, 14);
    pen.lineTo(-14, 14);
    pen.closePath();
    pen.fill();
    pen.stroke();
    pen.restore();
  }

  // ---- Drawing ------------------------------------------------------------------------------
  let yaw = START.heading;
  let lean = 0;
  let nod = 0;
  let shake = 0;
  let spin = 0;
  let lastSpeed = 0;
  let intro = 0;
  const eye = new Vector3(0, 90, -120);
  const look = new Vector3();
  const goal = new Vector3();

  /** Keeps buildings from getting between the camera and the car. */
  function clearDistance(wanted: number) {
    for (let d = 4; d < wanted; d += 0.75) {
      const x = car.x - Math.sin(yaw) * d;
      const z = car.z - Math.cos(yaw) * d;
      const y = car.y + 2 + d * 0.42;
      const inside = CITY.boxes.some(
        (b) => y < b.top + 1 && Math.abs(x - b.x) < b.w + 2 && Math.abs(z - b.z) < b.d + 2,
      );
      if (inside || Math.max(Math.abs(x), Math.abs(z)) > HALF - 1) return Math.max(4, d - 0.75);
    }
    return wanted;
  }
  let distance = 15;

  function moveCamera(dt: number) {
    if (!driving) {
      // Behind the start panel the camera circles over the city.
      if (!reduceMotion) intro += dt * 0.12;
      eye.set(Math.sin(intro + 2.6) * 95, 62, Math.cos(intro + 2.6) * 95);
      look.set(0, 0, 0);
    } else {
      const speed = Math.abs(forwardSpeed(car));
      let turn = (car.heading - yaw) % (Math.PI * 2);
      if (turn > Math.PI) turn -= Math.PI * 2;
      if (turn < -Math.PI) turn += Math.PI * 2;
      yaw += turn * (1 - Math.exp(-dt * 4.5));
      const wanted = (camera.aspect < 1 ? 17 : 13) + speed * 0.08;
      const free = clearDistance(wanted);
      distance += (free - distance) * (1 - Math.exp(-dt * (free < distance ? 14 : 3)));
      goal.set(
        car.x - Math.sin(yaw) * distance,
        car.y + 2.4 + distance * 0.4,
        car.z - Math.cos(yaw) * distance,
      );
      eye.lerp(goal, 1 - Math.exp(-dt * (reduceMotion ? 60 : 9)));
      goal.set(car.x + Math.sin(yaw) * 5, car.y + 2.6, car.z + Math.cos(yaw) * 5);
      look.lerp(goal, 1 - Math.exp(-dt * 12));
    }
    camera.position.copy(eye);
    if (shake > 0.01 && !reduceMotion) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }
    shake *= Math.exp(-dt * 8);
    camera.lookAt(look);
  }

  function drawCar(dt: number, input: Input) {
    const speed = forwardSpeed(car);
    view.car.position.set(car.x, car.y, car.z);
    view.car.rotation.y = car.heading;
    lean += (car.steer * Math.min(1, Math.abs(speed) / 25) * 0.16 - lean) * Math.min(1, dt * 8);
    const pull = Math.max(-1, Math.min(1, (speed - lastSpeed) / Math.max(dt, 0.001) / 60));
    const pitch = car.grounded ? -pull * 0.09 : -car.vy * 0.018;
    nod += (pitch - nod) * Math.min(1, dt * 8);
    view.shell.rotation.set(nod, 0, lean);
    lastSpeed = speed;
    spin += (speed * dt) / 0.62;
    for (const { wheel, roll, front } of view.wheels) {
      roll.rotation.x = spin;
      if (front) wheel.rotation.y = -input.steer * 0.45;
    }
  }

  let width = 0;
  let height = 0;
  let sharp = Math.min(devicePixelRatio, phone ? 1.5 : 2);
  function resize() {
    width = root.clientWidth;
    height = root.clientHeight;
    renderer.setPixelRatio(sharp);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 68 : 55;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(root);
  new MutationObserver(view.paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  resize();

  let last = performance.now();
  let left = 0;
  let frames = 0;
  let slow = 0;
  const still: Input = { throttle: 0, steer: 0, boost: false, jump: false };
  function frame(now: number) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const input = busy() ? still : readInput();
    left += dt;
    while (left >= STEP) {
      left -= STEP;
      const wasGrounded = car.grounded;
      const bump = stepCar(car, input, CITY, STEP);
      const knock = stepProps(props, car, CITY, STEP);
      if (wasGrounded && !car.grounded && input.jump) play('jump');
      if (bump > 9 || knock > 9) {
        play('knock');
        shake = Math.max(shake, Math.min(1, Math.max(bump * 0.03, knock * 0.012)));
      }
    }

    props.forEach((prop, i) => {
      const mesh = view.propMeshes[i]!;
      const lift = prop.kind === 'pin' ? 0.4 : 0;
      mesh.position.set(prop.x, prop.y + lift, prop.z);
      if (prop.asleep) return;
      // Roll in the direction of travel.
      mesh.rotation.x += (prop.vz * dt) / prop.radius;
      mesh.rotation.z -= (prop.vx * dt) / prop.radius;
    });

    drawCar(dt, input);
    moveCamera(dt);
    moveConfetti(dt);
    for (const sign of view.signs) {
      sign.rotation.y = Math.atan2(camera.position.x - sign.position.x, camera.position.z - sign.position.z);
    }
    const focus = driving ? car : START;
    sun.position.set(focus.x + 45, 80, focus.z - 35);
    sun.target.position.set(focus.x, 0, focus.z);
    if (driving) {
      const place = placeNear(car.x, car.z);
      if (place !== near) showPlace(place);
      engine(busy() ? 0 : Math.abs(forwardSpeed(car)) / 55 + Math.abs(input.throttle) * 0.15);
      if (frames % 3 === 0) drawMap();
    }
    if (frames % 20 === 0) view.loadScreens(driving ? car.x : 0, driving ? car.z : 0);
    renderer.render(scene, camera);

    // A slow phone gets fewer pixels instead of fewer frames.
    frames++;
    if (dt > 0.03) slow++;
    if (frames % 90 === 0) {
      if (slow > 45 && sharp > 0.8) {
        sharp = Math.max(0.75, sharp * 0.75);
        resize();
      }
      slow = 0;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => document.hidden && engine(0));
}
