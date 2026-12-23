import { Vector3 } from 'three';
import { CITY, HALF, PLACES, START, makeProps, placeNear, type CityProp, type Place } from '../data/city';
import { forwardSpeed, groundAt, makeCar, stepCar, stepProps, type Input } from '../lib/car';
import { reduceMotion } from '../lib/motion';
import { play } from '../ui/sound';
import { makeCarAudio } from './car-audio';
import { NEON, makeScene } from './city-scene';
import { makeRadio } from './radio';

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

/** Ways to look at the car: how far back, how high for that distance, and how quickly it follows. */
const VIEWS = [
  { name: 'CHASE', back: 12, rise: 0.38, follow: 4.5 },
  { name: 'CLOSE', back: 7.5, rise: 0.42, follow: 7 },
  { name: 'SKY', back: 26, rise: 1.25, follow: 2.5 },
];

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
    if (event.code === 'KeyC') nextView();
    if (event.code === 'KeyM') tune();
    if (event.code === 'KeyH' && !event.repeat) honk();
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
    trail.length = 0;
    yaw = START.heading;
  }
  find('reset').addEventListener('click', () => {
    reset();
    canvas.focus();
  });

  let viewIndex = 0;
  function nextView() {
    viewIndex = (viewIndex + 1) % VIEWS.length;
    say(`${VIEWS[viewIndex]!.name} VIEW`);
  }
  find('view').addEventListener('click', () => {
    nextView();
    canvas.focus();
  });

  const carAudio = makeCarAudio();
  const radio = makeRadio();
  function tune() {
    radio.next();
    say(radio.name);
    find('radio').textContent = radio.name;
  }
  find('radio').textContent = radio.name;
  find('radio').addEventListener('click', () => {
    tune();
    canvas.focus();
  });
  function honk() {
    play('horn');
  }
  find('horn').addEventListener('click', () => {
    honk();
    canvas.focus();
  });
  // The page already has a sound switch. This button is only here because the game is better with it.
  const soundSwitch = document.querySelector<HTMLElement>('[data-sound-toggle]');
  const soundButton = find('sound');
  const showSound = () =>
    (soundButton.hidden = !soundSwitch || soundSwitch.hidden || soundSwitch.ariaPressed === 'true');
  showSound();
  soundButton.addEventListener('click', () => {
    soundSwitch?.click();
    showSound();
    find('start').focus();
  });

  const toast = find('toast');
  /** A few words that pop up over the car, like "NICE FLIP". */
  function say(text: string) {
    toast.textContent = text;
    toast.getAnimations().forEach((a) => a.cancel());
    toast.animate(
      [
        { opacity: 0, scale: 0.6, rotate: '-6deg' },
        { opacity: 1, scale: 1.1, rotate: '-3deg', offset: 0.12 },
        { opacity: 1, scale: 1, rotate: '-3deg', offset: 0.8 },
        { opacity: 0, scale: 1, rotate: '-3deg' },
      ],
      { duration: 1300, easing: 'ease-out' },
    );
  }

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

  const { puff, skid } = view.effects;
  const colors = Object.values(NEON);
  const spread = (size: number) => (Math.random() - 0.5) * size;
  function burst(x: number, y: number, z: number) {
    if (reduceMotion) return;
    for (let i = 0; i < (phone ? 60 : 140); i++) {
      const color = colors[i % colors.length]!;
      const speed = { vx: spread(30), vy: Math.random() * 22 + 8, vz: spread(30) };
      puff({ x, y, z, ...speed, color, size: 0.7, life: 2.4 + Math.random(), gravity: 26 });
    }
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
  let squash = 0;
  let squashSpeed = 0;
  let slope = 0;
  let zoom = 0;
  let lastSpeed = 0;
  let intro = 0;
  const eye = new Vector3(0, 90, -120);
  const look = new Vector3();
  const goal = new Vector3();

  /** Keeps buildings from getting between the camera and the car. */
  function clearDistance(wanted: number, rise: number) {
    for (let d = 4; d < wanted; d += 0.75) {
      const x = car.x - Math.sin(yaw) * d;
      const z = car.z - Math.cos(yaw) * d;
      const y = car.y + 2 + d * rise;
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
      const speed = Math.hypot(car.vx, car.vz);
      const { back, rise, follow } = VIEWS[viewIndex]!;
      // In a slide the camera looks where the car is going, not where its nose points.
      const going = speed > 8 && forwardSpeed(car) > 0 ? Math.atan2(car.vx, car.vz) : car.heading;
      let slip = (going - car.heading) % (Math.PI * 2);
      if (slip > Math.PI) slip -= Math.PI * 2;
      if (slip < -Math.PI) slip += Math.PI * 2;
      let turn = (car.heading + slip * 0.45 - yaw) % (Math.PI * 2);
      if (turn > Math.PI) turn -= Math.PI * 2;
      if (turn < -Math.PI) turn += Math.PI * 2;
      yaw += turn * (1 - Math.exp(-dt * follow));
      const wanted = back * (camera.aspect < 1 ? 1.3 : 1) + speed * 0.07;
      const free = clearDistance(wanted, rise);
      distance += (free - distance) * (1 - Math.exp(-dt * (free < distance ? 14 : 3)));
      goal.set(
        car.x - Math.sin(yaw) * distance,
        car.y + 2.2 + distance * rise,
        car.z - Math.cos(yaw) * distance,
      );
      eye.lerp(goal, 1 - Math.exp(-dt * (reduceMotion ? 60 : 9)));
      // Looks a little into the corner.
      const side = -car.steer * Math.min(3.5, speed * 0.1);
      goal.set(
        car.x + Math.sin(yaw) * 5 + Math.cos(yaw) * side,
        car.y + 2.4,
        car.z + Math.cos(yaw) * 5 - Math.sin(yaw) * side,
      );
      look.lerp(goal, 1 - Math.exp(-dt * 12));
    }
    camera.position.copy(eye);
    // Speed widens the view.
    const wide =
      driving && !reduceMotion
        ? Math.min(1, Math.hypot(car.vx, car.vz) / 60) * 12 + (car.boosting ? 8 : 0)
        : 0;
    zoom += (wide - zoom) * (1 - Math.exp(-dt * 5));
    camera.fov = (camera.aspect < 1 ? 68 : 55) + zoom;
    camera.updateProjectionMatrix();
    if (car.boosting) shake = Math.max(shake, 0.12);
    if (shake > 0.01 && !reduceMotion) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }
    shake *= Math.exp(-dt * 8);
    camera.lookAt(look);
  }

  const { rally } = view;
  /** Where each back wheel was, to draw its mark on the road from there. */
  const trail: { x: number; z: number }[] = [];
  function drawCar(dt: number, input: Input) {
    const speed = forwardSpeed(car);
    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    const side = car.vx * cos - car.vz * sin;
    rally.car.position.set(car.x, car.y, car.z);
    rally.car.rotation.y = car.heading;

    // The body leans out of corners, dips under braking and bounces on its springs.
    const roll = car.steer * Math.min(1, Math.abs(speed) / 25) * (car.drifting ? 0.2 : 0.13);
    lean += (roll - lean) * Math.min(1, dt * 8);
    const pull = Math.max(-1, Math.min(1, (speed - lastSpeed) / Math.max(dt, 0.001) / 60));
    nod += ((car.grounded ? -pull * 0.09 : 0) - nod) * Math.min(1, dt * 8);
    squashSpeed += (-squash * 260 - squashSpeed * 13) * dt;
    squash = Math.max(-0.32, Math.min(0.2, squash + squashSpeed * dt));
    const rattle = Math.min(1, Math.abs(speed) / 30) * 0.015 * Math.sin(spin * 1.7);
    rally.shell.position.y = squash + rattle;
    rally.shell.rotation.set(nod, 0, lean);
    lastSpeed = speed;

    // The whole car follows the ground on ramps and its path in the air.
    const front = groundAt(CITY, car.x + sin * 1.4, car.z + cos * 1.4, car.y + 0.5);
    const rear = groundAt(CITY, car.x - sin * 1.4, car.z - cos * 1.4, car.y + 0.5);
    const incline = car.grounded
      ? -Math.atan2(front - rear, 2.8)
      : Math.max(-0.5, Math.min(0.5, -car.vy * 0.022));
    slope += (incline - slope) * Math.min(1, dt * 12);
    // Starts quickly and settles gently.
    const turn = car.flip > 0 ? (1 - (1 - car.flip) ** 2) * Math.PI * 2 * car.flipDir : 0;
    rally.tumble.rotation.set(slope + (car.flipAxis === 'x' ? turn : 0), 0, car.flipAxis === 'z' ? turn : 0);

    spin += (speed * dt) / rally.wheelRadius;
    const aim = Math.max(
      -0.6,
      Math.min(0.6, -input.steer * 0.42 + (car.drifting ? Math.atan2(side, speed) : 0)),
    );
    for (const { wheel, roll: tyre, front: steers } of rally.wheels) {
      tyre.rotation.x = spin;
      if (steers) wheel.rotation.y += (aim - wheel.rotation.y) * Math.min(1, dt * 14);
    }
    rally.flaps.rotation.x = Math.min(0.9, Math.abs(speed) * 0.018) + Math.sin(spin) * 0.06;
    rally.antenna.rotation.set(
      -Math.min(0.5, speed * 0.012) + squash,
      0,
      lean * 2 + Math.sin(spin * 0.5) * 0.04,
    );
    const braking = input.throttle < 0 && speed > 1;
    for (const lamp of rally.brakes) lamp.color.set(braking || car.drifting ? '#ff3b3b' : '#8a0f16');

    trackEffects(sin, cos, speed, Math.abs(side));
  }

  function trackEffects(sin: number, cos: number, speed: number, slide: number) {
    const at = (x: number, z: number) => ({ x: car.x + sin * z + cos * x, z: car.z + cos * z - sin * x });
    const sliding = car.grounded && (car.drifting || slide > 7) && Math.abs(speed) + slide > 9;
    [1.3, -1.3].forEach((x, i) => {
      const wheel = at(x, -1.45);
      const from = trail[i];
      if (!sliding) {
        delete trail[i];
        return;
      }
      if (!from) trail[i] = wheel;
      else if (Math.hypot(wheel.x - from.x, wheel.z - from.z) > 0.5) {
        skid(from.x, from.z, wheel.x, wheel.z, car.y);
        trail[i] = wheel;
        if (!reduceMotion && Math.random() < 0.7) {
          const drift = { vx: spread(3), vy: 1.5 + Math.random() * 2, vz: spread(3) };
          puff({
            ...wheel,
            y: car.y + 0.4,
            ...drift,
            color: Math.random() < 0.3 ? '#cfcabd' : '#f4f0e6',
            size: 0.4 + Math.random() * 0.7,
            life: 0.4 + Math.random() * 0.5,
            grows: true,
          });
        }
      }
    });
    if (reduceMotion || !car.boosting) return;
    for (const x of [0.5, 0.85]) {
      const pipe = at(x, -2.7);
      const color = ['#fbff48', '#ff9f1c', '#ff70a6'][Math.floor(Math.random() * 3)]!;
      const back = { vx: car.vx - sin * 9 + spread(2), vy: spread(2), vz: car.vz - cos * 9 + spread(2) };
      puff({ ...pipe, y: car.y + 0.55, ...back, color, size: 0.55, life: 0.22 });
    }
  }

  /** Dust, a squashed body and a bump when the car comes down. */
  function land(fall: number) {
    squashSpeed -= Math.min(7, fall * 0.28);
    if (fall > 11) {
      shake = Math.max(shake, Math.min(0.7, fall * 0.025));
    }
    if (fall > 5) play('land', 0, Math.min(1, fall / 22));
    if (reduceMotion || fall < 6) return;
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const out = { vx: Math.sin(angle) * 9, vy: 2, vz: Math.cos(angle) * 9 };
      puff({
        x: car.x,
        y: car.y + 0.3,
        z: car.z,
        ...out,
        color: '#e8e4da',
        size: 0.8,
        life: 0.5,
        grows: true,
      });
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
  }
  new ResizeObserver(resize).observe(root);
  new MutationObserver(view.paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  resize();

  /** One sound per kind of thing at a time, or a full strike would be a wall of noise. */
  const quietUntil: Record<string, number> = {};
  function clack(kind: CityProp['kind'], force: number) {
    const now = performance.now();
    if (now < (quietUntil[kind] ?? 0)) return;
    quietUntil[kind] = now + 45;
    play(kind, 0, force);
  }

  let last = performance.now();
  let left = 0;
  let frames = 0;
  let slow = 0;
  let pace = 1;
  let wasFlipping = false;
  const meter = find('meter');
  const still: Input = { throttle: 0, steer: 0, boost: false, jump: false };
  function frame(now: number) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const input = busy() ? still : readInput();
    // Big jumps float for a moment at the top.
    const high = !car.grounded && car.y - groundAt(CITY, car.x, car.z, car.y) > 4 && Math.abs(car.vy) < 9;
    pace += ((high && !reduceMotion ? 0.5 : 1) - pace) * (1 - Math.exp(-dt * 10));
    left += dt * pace;
    while (left >= STEP) {
      left -= STEP;
      const wasGrounded = car.grounded;
      const fall = -car.vy;
      const bump = stepCar(car, input, CITY, STEP);
      let knock = 0;
      stepProps(props, car, CITY, STEP, (prop, strength, byCar) => {
        if (byCar) knock = Math.max(knock, strength);
        if (strength > 3) clack(prop.kind, Math.min(1, strength / 24));
      });
      if (wasGrounded && !car.grounded && input.jump) play('jump');
      if (!wasGrounded && car.grounded) land(fall);
      if (bump > 9 || knock > 9) {
        if (bump > 9) play('crash', 0, Math.min(1, bump / 40));
        if (bump > 9 && !reduceMotion) {
          for (let i = 0; i < 10; i++) {
            const speed = { vx: spread(16), vy: Math.random() * 9, vz: spread(16) };
            puff({
              x: car.x,
              y: car.y + 1,
              z: car.z,
              ...speed,
              color: '#fbff48',
              size: 0.25,
              life: 0.5,
              gravity: 26,
            });
          }
        }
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
    view.effects.update(dt * pace);
    if (!wasFlipping && car.flip > 0) play('whoosh');
    if (wasFlipping && car.flip === 0)
      say(car.flipAxis === 'z' ? 'BARREL ROLL' : car.flipDir > 0 ? 'FRONT FLIP' : 'BACK FLIP');
    wasFlipping = car.flip > 0;
    meter.style.scale = `${car.boost.toFixed(3)} 1`;
    meter.classList.toggle('is-low', car.boost < 0.15);
    for (const sign of view.signs) {
      sign.rotation.y = Math.atan2(camera.position.x - sign.position.x, camera.position.z - sign.position.z);
    }
    const focus = driving ? car : START;
    sun.position.set(focus.x + 45, 80, focus.z - 35);
    sun.target.position.set(focus.x, 0, focus.z);
    if (driving) {
      const place = placeNear(car.x, car.z);
      if (place !== near) showPlace(place);
      radio.update(!document.hidden);
      if (busy()) carAudio.silence();
      else {
        const slide = Math.abs(car.vx * Math.cos(car.heading) - car.vz * Math.sin(car.heading));
        carAudio.update(
          {
            speed: Math.abs(forwardSpeed(car)),
            throttle: input.throttle,
            loose: !car.grounded || car.drifting,
            slide,
            boosting: car.boosting,
            grounded: car.grounded,
            gravel: false,
          },
          dt,
        );
      }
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
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    carAudio.silence();
    radio.update(false);
  });
}
