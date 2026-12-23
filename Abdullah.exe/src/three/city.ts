import { Box3, Matrix4, Quaternion, Raycaster, Vector2, Vector3 } from 'three';
import {
  CITY,
  PARKS,
  PLACES,
  START,
  hallAt,
  makeProps,
  placeNear,
  weather,
  type CityProp,
  type Place,
} from '../data/city';
import { AREAS, EDGE, SEA, areaAt, covered, inCut, surfaceAt, terrainAt, type Surface } from '../data/world';
import { COINS, coinArea, throughPortal } from '../data/secrets';
import { forwardSpeed, groundAt, makeCar, stepCar, stepProps, type Input } from '../lib/car';
import { makeCrowd, startle, stepCrowd } from '../lib/crowd';
import { reduceMotion } from '../lib/motion';
import { GAMES, type Game } from '../lib/games';
import { makeTraffic, stepTraffic } from '../lib/traffic';
import { play } from '../ui/sound';
import { makeCarAudio } from './car-audio';
import { NEON, makeScene } from './city-scene';
import { makeLife } from './life-models';
import { makeGames } from './minigames';
import { makeRadio } from './radio';
import { goldPlate, makeSecrets } from './secrets';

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
  { name: 'DRIVER', back: 0, rise: 0, follow: 9 },
];

/** Dust in the colour of the ground. Hard ground makes none. */
const DUST: Partial<Record<Surface, string[]>> = {
  gravel: ['#c98f55', '#e0b27c'],
  sand: ['#ffe39a', '#f2cf77'],
  grass: ['#58d667', '#8a4b20'],
  water: ['#ffffff', '#8fd0ff'],
};
/** These fall over flat instead of rolling. */
const TOPPLES = new Set<CityProp['kind']>(['lamp', 'sign', 'fence', 'umbrella', 'bench']);
const METAL = new Set<CityProp['kind']>(['lamp', 'sign', 'hydrant', 'bin', 'barrel']);
/** The eyes of the driver, measured from the middle of the car. */
const SEAT = new Vector3(0.4, 2.08, -0.72);
const START_VIEW = { ...START, y: 0 };
const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);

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
  const { renderer, scene, camera, sky } = view;
  const traffic = makeTraffic(phone ? 10 : 22);
  const blocks = [...PLACES, ...PARKS];
  const crowd = makeCrowd(blocks, phone ? 36 : 90, phone ? 6 : 16);
  const birdSpots = [
    { x: 6, z: -4 },
    ...PARKS.map(({ x, z }) => ({ x: x + 7, z: z + 7 })),
    { x: -60, z: -136 },
  ];
  const life = makeLife(scene, view.outline, traffic, crowd, birdSpots, phone ? 18 : 42);

  let car = makeCar(START.x, START.z, START.heading);
  const held = new Set<string>();
  const stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0 };
  let driving = false;
  let near: Place | undefined;
  /** A clicked building keeps its card open for a moment, also from further away. */
  const picked = { place: undefined as Place | undefined, until: 0 };
  const found = readFound();

  // ---- Controls -----------------------------------------------------------------------------
  const atlas = find<HTMLDialogElement>('atlas');
  const controls = find<HTMLDialogElement>('controls');
  const showControls = () => {
    held.clear();
    controls.showModal();
  };
  find('open-controls').addEventListener('click', showControls);
  find('close-controls').addEventListener('click', () => controls.close());
  controls.addEventListener('close', () => canvas.focus());
  const busy = () => list.open || atlas.open || controls.open || games.open || !driving;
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
    if (event.code === 'KeyG') games.showMenu();
    if (event.code === 'KeyP') openAtlas();
    if (event.code === 'KeyK') showControls();
    if (event.code === 'KeyC') nextView();
    if (event.code === 'KeyM') tune();
    if (event.code === 'KeyT') nextSky();
    if (event.code === 'KeyH' && !event.repeat) honk();
    if ((event.code === 'Enter' || event.code === 'KeyE') && !onControl && !event.repeat) {
      find('links').querySelector<HTMLElement>('a, button')?.click();
    }
  });
  // A clicked button would keep the focus, and Space would press it again instead of jumping.
  // Presses with the keyboard have no click count, so tabbing around still works.
  document.addEventListener('click', (event) => {
    if (event.detail && !busy() && (event.target as Element).closest('button')) canvas.focus();
  });
  window.addEventListener('keyup', (event) => held.delete(KEYS[event.code] ?? ''));
  window.addEventListener('blur', () => held.clear());

  const knob = find('stick');
  const showStick = () => {
    knob.hidden = stick.id < 0;
    knob.style.translate = `${stick.x - 56}px ${stick.y - 56}px`;
    (knob.firstElementChild as HTMLElement).style.translate = `${stick.dx * 36}px ${stick.dy * 36}px`;
  };
  /** Looking around: hold the right mouse button, or use a second finger. */
  const orbit = { id: -1, x: 0, y: 0, yaw: 0, pitch: 0 };
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointerdown', (event) => {
    if (busy()) return;
    const mouse = event.pointerType === 'mouse';
    if (mouse ? event.button === 2 : stick.id >= 0 && orbit.id < 0) {
      canvas.setPointerCapture(event.pointerId);
      Object.assign(orbit, { id: event.pointerId, x: event.clientX, y: event.clientY });
    }
    if (mouse || stick.id >= 0) return;
    canvas.setPointerCapture(event.pointerId);
    Object.assign(stick, { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
    showStick();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId === orbit.id) {
      orbit.yaw = Math.atan2(
        Math.sin(orbit.yaw - (event.clientX - orbit.x) * 0.006),
        Math.cos(orbit.yaw - (event.clientX - orbit.x) * 0.006),
      );
      orbit.pitch = Math.max(-0.5, Math.min(1.1, orbit.pitch + (event.clientY - orbit.y) * 0.004));
      Object.assign(orbit, { x: event.clientX, y: event.clientY });
    }
    if (event.pointerId !== stick.id) return;
    const dx = (event.clientX - stick.x) / 55;
    const dy = (event.clientY - stick.y) / 55;
    const length = Math.max(1, Math.hypot(dx, dy));
    Object.assign(stick, { dx: dx / length, dy: dy / length });
    showStick();
  });
  // A short click or tap on a building close by. Holding is steering or looking around.
  const tap = { time: 0, x: 0, y: 0 };
  const ray = new Raycaster();
  canvas.addEventListener('pointerdown', ({ timeStamp, clientX, clientY, button }) =>
    Object.assign(tap, { time: button ? 0 : timeStamp, x: clientX, y: clientY }),
  );
  canvas.addEventListener('pointerup', (event) => {
    if (
      busy() ||
      event.timeStamp - tap.time > 300 ||
      Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 9
    )
      return;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new Vector2(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2),
      view.camera,
    );
    let nearest = Infinity;
    let place: Place | undefined;
    const hit = new Vector3();
    for (const p of PLACES) {
      const box = new Box3(
        new Vector3(p.x - p.size - 1, 0, p.z - p.size - 1),
        new Vector3(p.x + p.size + 1, p.height + 6, p.z + p.size + 1),
      );
      if (!ray.ray.intersectBox(box, hit)) continue;
      const far = hit.distanceTo(view.camera.position);
      if (far < nearest) [nearest, place] = [far, p];
    }
    if (!place || Math.max(Math.abs(place.x - car.x), Math.abs(place.z - car.z)) - place.size > 13) return;
    view.pokeBuilding(place);
    play('hello', 4);
    Object.assign(picked, { place, until: performance.now() + 6000 });
  });
  const release = (event: PointerEvent) => {
    if (event.pointerId === orbit.id) orbit.id = -1;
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
    games.stop();
    car = makeCar(START.x, START.z, START.heading);
    makeTraffic(traffic.length).forEach((fresh, i) => Object.assign(traffic[i]!, fresh));
    resetProps();
    trail.length = 0;
    yaw = START.heading;
  }
  /** How far each street thing has fallen over, and in which direction. */
  const falls = props.map(() => ({ tip: 0, spin: 0, axis: new Vector3() }));
  /** Broken hydrants. */
  const spouts: { x: number; y: number; z: number; until: number }[] = [];
  function resetProps() {
    spouts.length = 0;
    const fresh = makeProps();
    props.forEach((prop, i) => Object.assign(prop, fresh[i]));
    props.forEach((prop, i) => {
      Object.assign(falls[i]!, { tip: 0, spin: 0 });
      const mesh = view.propMeshes[i]!;
      mesh.rotation.set(0, prop.turn, 0);
      mesh.position.set(prop.x, prop.y, prop.z);
      view.syncProp(prop);
    });
    view.lamps.forEach((lamp, i) => showPool(lamp, i, true));
  }
  /** The light on the ground under a street lamp. Gone when the lamp is knocked over. */
  function showPool({ x, z, turn }: CityProp, i: number, on: boolean) {
    sky.setPool(i, x + Math.sin(turn) * 1.8, z + Math.cos(turn) * 1.8, on);
  }
  resetProps();
  function onKnock(prop: CityProp, i: number) {
    if (prop.kind === 'lamp') showPool(prop, view.lamps.indexOf(prop), false);
    if (prop.kind !== 'hydrant' || falls[i]!.tip) return;
    falls[i]!.tip = 1;
    spouts.push({ x: prop.x, y: prop.y, z: prop.z, until: performance.now() + 14000 });
  }

  /** The last dry place, to come back to after a swim. */
  const dry = { x: START.x, y: 0, z: START.z, heading: START.heading };
  let area: string | undefined;
  let hall: Place | undefined;
  function watchGround() {
    const ground = surfaceAt(car.x, car.z);
    if (car.y < SEA - 1.5) {
      play('splash');
      say('SPLASH!');
      if (!reduceMotion) {
        for (let i = 0; i < 40; i++) {
          const speed = { vx: spread(16), vy: 8 + Math.random() * 14, vz: spread(16) };
          const color = i % 3 ? '#8fd0ff' : '#ffffff';
          puff({ x: car.x, y: SEA + 0.3, z: car.z, ...speed, color, size: 0.7, life: 1.2, gravity: 26 });
        }
      }
      const { boost } = car;
      car = { ...makeCar(dry.x, dry.z, dry.heading + Math.PI), y: dry.y, boost };
      yaw = car.heading;
      trail.length = 0;
      return;
    }
    if (car.grounded && ground !== 'water' && ground !== 'sand') {
      Object.assign(dry, { x: car.x, y: car.y, z: car.z, heading: car.heading });
    }
    const inside = hallAt(car.x, car.z);
    if (inside && inside !== hall) {
      say(`INSIDE ${inside.name.toUpperCase()}`);
      car.boost = 1;
      play('whoosh');
    }
    hall = inside;
    const now = areaAt(car.x, car.z);
    if (now && now !== area) say(now);
    area = now;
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
  function showSky() {
    find('sky').textContent = sky.name;
    weather.grip = sky.raining ? 0.72 : 1;
  }
  showSky();
  function nextSky() {
    sky.next();
    say(sky.name);
    showSky();
  }
  find('sky').addEventListener('click', () => {
    nextSky();
    canvas.focus();
  });
  function honk() {
    play('horn');
    startle(crowd, car.x, car.z);
    life.scareBirds(car.x, car.z, 26);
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

  const games = makeGames({
    scene,
    outline: view.outline,
    find,
    car: () => car,
    place(x, z, heading) {
      car = { ...makeCar(x, z, heading), boost: 1 };
      yaw = heading;
      trail.length = 0;
      held.clear();
    },
    tidy: resetProps,
    onMedal: () => checkAll(),
    say,
    burst: (x, y, z) => burst(x, y, z),
  });
  find('open-games').addEventListener('click', () => games.showMenu());
  const secrets = makeSecrets(scene, view.outline, (count, { x, y, z }) => {
    say(count === COINS.length ? 'ALL COINS FOUND!' : `COIN ${count} / ${COINS.length}`);
    burst(x, y, z);
    checkAll();
  });

  // ---- Finding places -----------------------------------------------------------------------
  const card = find('card');
  function fillCard(name: string, tagline: string, color: string) {
    card.style.setProperty('--accent', color);
    find('name').textContent = name;
    find('tagline').textContent = tagline;
  }
  let offer: Game | undefined;
  /** The card for a minigame, at its sign. */
  function showOffer(game: Game | undefined) {
    offer = game;
    card.classList.toggle('is-up', Boolean(game));
    card.inert = !game;
    if (!game) return;
    fillCard(game.name, game.how, game.color);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'PLAY';
    button.className =
      'press cursor-hover border-2 border-line bg-(--accent) px-4 py-2 font-mono text-sm font-bold text-black shadow-hard-sm';
    button.addEventListener('click', () => {
      games.start(game);
      canvas.focus();
    });
    find('links').replaceChildren(button);
  }
  function showPlace(place: Place | undefined) {
    near = place;
    card.classList.toggle('is-up', Boolean(place));
    card.inert = !place;
    if (!place) return;
    fillCard(place.name, place.tagline, NEON[place.color]);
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
    checkAll();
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
  const MAP_COLORS: Record<Surface, string> = {
    road: '#121212',
    concrete: '#3a3a3a',
    grass: '#14532d',
    gravel: '#a5672f',
    sand: '#c9a24a',
    water: '#1d4ed8',
    pitch: '#33ff57',
  };
  const mapLand = document.createElement('canvas');
  mapLand.width = mapLand.height = 160;
  const earth = mapLand.getContext('2d')!;
  for (let i = 0; i < 160; i++) {
    for (let j = 0; j < 160; j++) {
      const v = (n: number) => EDGE - ((n + 0.5) / 160) * EDGE * 2;
      earth.fillStyle = MAP_COLORS[surfaceAt(v(i), v(j))];
      earth.fillRect(i, j, 1, 1);
    }
  }
  function drawMap(map: HTMLCanvasElement) {
    const pen = map.getContext('2d')!;
    // Everything below is measured for a map of this size.
    const size = 320;
    pen.setTransform(map.width / size, 0, 0, map.width / size, 0, 0);
    pen.imageSmoothingEnabled = false;
    // The start looks along +z with +x on the left, so both axes are flipped to match the view.
    const at = (v: number) => size / 2 - (v / EDGE) * (size / 2);
    pen.drawImage(mapLand, 0, 0, size, size);
    for (const place of PLACES) {
      const side = place.landmark ? 11 : 14;
      pen.fillStyle = found.has(place.id) ? NEON[place.color] : '#77738a';
      pen.fillRect(at(place.x) - side / 2, at(place.z) - side / 2, side, side);
    }
    for (const { start, sign, color } of games.active ? [] : GAMES) {
      const { x, z } = sign ?? start;
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(at(x), at(z), 7, 0, Math.PI * 2);
      pen.fill();
    }
    if (games.target) {
      pen.fillStyle = '#fbff48';
      pen.fillRect(at(games.target.x) - 13, at(games.target.z) - 13, 26, 26);
    }
    pen.fillStyle = '#ffffff';
    for (const { x, z } of traffic) pen.fillRect(at(x) - 2, at(z) - 2, 4, 4);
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

  const smallMap = find<HTMLCanvasElement>('map');

  /** The big map, with everything there is to find. Coins only give away their area. */
  function openAtlas() {
    held.clear();
    const big = find<HTMLCanvasElement>('big-map');
    drawMap(big);
    const pen = big.getContext('2d')!;
    pen.font = '700 9px "Space Grotesk", sans-serif';
    pen.textAlign = 'center';
    for (const {
      name,
      at: [x1, z1, x2, z2],
    } of AREAS) {
      const [x, y] = [160 - ((x1 + x2) / 2 / EDGE) * 160, 160 - ((z1 + z2) / 2 / EDGE) * 160];
      const wide = pen.measureText(name).width + 8;
      const left = Math.max(2, Math.min(318 - wide, x - wide / 2));
      pen.fillStyle = '#fbff48';
      pen.fillRect(left, y - 7, wide, 13);
      pen.fillStyle = '#121212';
      pen.fillText(name, left + wide / 2, y + 3);
    }
    const row = (name: string, done: number, all: number) => {
      const item = document.createElement('li');
      item.className = 'flex justify-between gap-4 border-b-2 border-line py-1 font-mono text-sm';
      const label = document.createElement('span');
      label.textContent = name;
      const value = document.createElement('b');
      value.textContent = `${done} / ${all}`;
      item.append(label, value);
      if (done === all) item.classList.add('bg-neo-green', 'px-2', 'text-black');
      return item;
    };
    const areas = [...new Set(COINS.map(coinArea))];
    find('progress').replaceChildren(
      row('Places', found.size, PLACES.length),
      row('Medals', games.medals, GAMES.length),
      row('Coins', secrets.taken.size, COINS.length),
    );
    find('coin-areas').replaceChildren(
      ...areas.map((area) => {
        const mine = COINS.flatMap((coin, i) => (coinArea(coin) === area ? [i] : []));
        return row(area, mine.filter((i) => secrets.taken.has(i)).length, mine.length);
      }),
    );
    find('percent').textContent = `${Math.floor(doneShare() * 100)}%`;
    atlas.showModal();
  }
  find('open-map').addEventListener('click', openAtlas);
  find('close-atlas').addEventListener('click', () => atlas.close());
  atlas.addEventListener('close', () => canvas.focus());

  const doneShare = () =>
    (found.size + games.medals + secrets.taken.size) / (PLACES.length + GAMES.length + COINS.length);
  let golden = false;
  /** Everything found: the car turns to gold, now and on every later visit. */
  function checkAll(quiet = false) {
    if (golden || doneShare() < 1) return;
    golden = true;
    goldPlate(view.rally.car);
    if (quiet) return;
    say('100%! GOLDEN CAR');
    play('found');
    for (let i = 0; i < 3; i++) burst(car.x + spread(20), 12, car.z + spread(20));
  }

  // ---- Tips ---------------------------------------------------------------------------------
  /** Shown one after another on the first visit. Each one goes away when you do it. */
  const tips: { text: string; done: () => boolean }[] = [
    {
      text: phone ? 'Push your thumb up to drive' : 'Hold W or the up arrow to drive',
      done: () => Math.hypot(car.vx, car.vz) > 14,
    },
    {
      text: phone ? 'Hold JUMP in a corner to drift' : 'Hold SPACE in a corner to drift',
      done: () => car.drifting,
    },
    {
      text: phone ? 'Drifting fills your BOOST. Use it!' : 'Drifting fills your boost. Hold SHIFT!',
      done: () => car.boosting,
    },
    {
      text: phone
        ? 'GAMES has five minigames. Tap the map for secrets'
        : 'G: minigames, P: map, K: all controls',
      done: () => tipAge > 7,
    },
  ];
  let tip = 0;
  let tipAge = 0;
  try {
    tip = localStorage.getItem('city-tips') ? tips.length : 0;
  } catch {
    // Storage is blocked. The tips simply come back next time.
  }
  function showTips(dt: number) {
    const box = find('tip');
    tipAge += dt;
    const current = tips[tip];
    box.hidden = !current || games.active || card.classList.contains('is-up');
    if (!current) return;
    if (box.textContent !== current.text) box.textContent = current.text;
    // Every tip stays long enough to be read.
    if (tipAge < 1.5 || !current.done()) return;
    tip++;
    tipAge = 0;
    if (tip < tips.length) return;
    try {
      localStorage.setItem('city-tips', 'done');
    } catch (error) {
      console.warn('The tips could not be saved:', error);
    }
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
  let bank = 0;
  let zoom = 0;
  let lastSpeed = 0;
  let intro = 0;
  const eye = new Vector3(0, 90, -120);
  const look = new Vector3();
  const goal = new Vector3();

  /** Keeps buildings from getting between the camera and the car. */
  function clearDistance(wanted: number, rise: number, yaw: number) {
    for (let d = 4; d < wanted; d += 0.75) {
      const x = car.x - Math.sin(yaw) * d;
      const z = car.z - Math.cos(yaw) * d;
      const y = car.y + 2 + d * rise;
      const inside = CITY.boxes.some(
        (b) =>
          y < b.top + 1 &&
          y > (b.base ?? 0) - 1 &&
          Math.abs(x - b.x) < b.w + 2 &&
          Math.abs(z - b.z) < b.d + 2,
      );
      if (inside || Math.max(Math.abs(x), Math.abs(z)) > EDGE - 1) return Math.max(4, d - 0.75);
    }
    return wanted;
  }
  let distance = 15;

  const seat = new Matrix4();
  const flat = new Quaternion();
  /** From behind the steering wheel. Returns false in the other views. */
  function sitInside(dt: number) {
    const inside = driving && VIEWS[viewIndex]!.name === 'DRIVER';
    rally.shell.visible = !inside;
    rally.cabin.visible = inside;
    const near = inside ? 0.1 : 0.5;
    if (camera.near !== near) camera.near = near;
    if (!inside) return false;
    rally.cabin.position.copy(rally.shell.position);
    rally.cabin.rotation.copy(rally.shell.rotation);
    const { box } = carAudio;
    rally.cockpit.update(
      {
        speed: Math.abs(forwardSpeed(car)),
        reversing: forwardSpeed(car) < -1,
        revs: box.revs,
        gear: box.gear,
        turbo: box.turbo,
        boost: car.boost,
        boosting: car.boosting,
        drifting: car.drifting,
        steer: car.steer,
        lean: car.steer * Math.min(1, Math.hypot(car.vx, car.vz) / 20) * 4,
        radio: radio.name,
        raining: sky.raining,
        night: sky.name === 'NIGHT',
      },
      dt,
      reduceMotion,
    );
    rally.car.updateMatrixWorld(true);
    seat.copy(rally.cabin.matrixWorld);
    camera.position.copy(SEAT).applyMatrix4(seat);
    // With reduced motion the view stays level, also in a flip.
    if (reduceMotion) camera.quaternion.setFromAxisAngle(UP, car.heading);
    else camera.quaternion.setFromRotationMatrix(seat);
    // A camera looks along -z, the car along +z.
    camera.quaternion.multiply(flat.setFromAxisAngle(UP, Math.PI + orbit.yaw));
    camera.quaternion.multiply(flat.setFromAxisAngle(RIGHT, -orbit.pitch - 0.08));
    eye.copy(camera.position);
    look.set(car.x + Math.sin(car.heading) * 5, car.y + 2.4, car.z + Math.cos(car.heading) * 5);
    yaw = car.heading;
    return true;
  }

  function moveCamera(dt: number) {
    // Back behind the car, once it drives and nobody holds the view.
    if (orbit.id < 0 && Math.hypot(car.vx, car.vz) > 5) {
      orbit.yaw *= Math.exp(-dt * 2.2);
      orbit.pitch *= Math.exp(-dt * 2.2);
    }
    const seated = sitInside(dt);
    if (!driving) {
      // Behind the start panel the camera circles over the city.
      if (!reduceMotion) intro += dt * 0.12;
      eye.set(Math.sin(intro + 2.6) * 95, 62, Math.cos(intro + 2.6) * 95);
      look.set(0, 0, 0);
    } else if (!seated) {
      const speed = Math.hypot(car.vx, car.vz);
      const { back, rise: normal, follow } = VIEWS[viewIndex]!;
      const rise = Math.max(0.06, normal + orbit.pitch);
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
      const around = yaw + orbit.yaw;
      const free = clearDistance(wanted, rise, around);
      distance += (free - distance) * (1 - Math.exp(-dt * (free < distance ? 14 : 3)));
      goal.set(
        car.x - Math.sin(around) * distance,
        car.y + 2.2 + distance * rise,
        car.z - Math.cos(around) * distance,
      );
      // The loop is best seen from the side.
      if (car.loop && !reduceMotion) goal.set(car.loop.x + 24, 13, car.loop.z - 16 * Math.sign(car.vz));
      else if (inCut(goal.x, goal.z) && car.y < 3 && (covered(goal.z) || covered(car.z))) goal.y = 4.6;
      else if ((hallAt(car.x, car.z) || (goal.y < 9 && hallAt(goal.x, goal.z))) && car.y < 3)
        goal.y = Math.min(goal.y, 4.4);
      else goal.y = Math.max(goal.y, terrainAt(goal.x, goal.z, goal.y) + 1.5);
      eye.lerp(goal, 1 - Math.exp(-dt * (reduceMotion || orbit.id >= 0 ? 60 : 9)));
      // Looks a little into the corner.
      const side = -car.steer * Math.min(3.5, speed * 0.1);
      goal.set(
        car.x + Math.sin(around) * 5 + Math.cos(around) * side,
        car.y + 2.4,
        car.z + Math.cos(around) * 5 - Math.sin(around) * side,
      );
      look.lerp(goal, 1 - Math.exp(-dt * 12));
    }
    if (!seated) camera.position.copy(eye);
    // Speed widens the view.
    const wide =
      driving && !reduceMotion
        ? Math.min(1, Math.hypot(car.vx, car.vz) / 60) * 12 + (car.boosting ? 8 : 0)
        : 0;
    zoom += (wide - zoom) * (1 - Math.exp(-dt * 5));
    camera.fov = (camera.aspect < 1 ? 68 : 55) + (seated ? 12 : 0) + zoom;
    camera.updateProjectionMatrix();
    if (car.boosting) shake = Math.max(shake, 0.12);
    if (shake > 0.01 && !reduceMotion) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }
    shake *= Math.exp(-dt * 8);
    if (!seated) camera.lookAt(look);
  }

  /** Lamp posts between the camera and the car disappear for a moment. */
  function clearView() {
    for (const lamp of view.lamps) {
      const mesh = view.propMeshes[props.indexOf(lamp)]!;
      const [ax, az] = [car.x - eye.x, car.z - eye.z];
      const [bx, bz] = [mesh.position.x - eye.x, mesh.position.z - eye.z];
      if (Math.abs(bx) > 40 || Math.abs(bz) > 40) continue;
      const along = Math.max(0, Math.min(1, (ax * bx + az * bz) / (ax * ax + az * az || 1)));
      const gap = Math.hypot(bx - ax * along, bz - az * along);
      const hide = eye.y < 9 && along < 0.8 && gap < 2.4;
      if (hide === mesh.scale.x < 1) continue;
      mesh.scale.setScalar(hide ? 0.001 : 1);
      view.syncProp(lamp);
    }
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
    rally.car.rotation.set(-car.angle, car.heading, 0);

    // The body leans out of corners, dips under braking and bounces on its springs.
    const roll = car.steer * Math.min(1, Math.abs(speed) / 25) * (car.drifting ? 0.12 : 0.09);
    lean += (roll - lean) * Math.min(1, dt * 8);
    const pull = Math.max(-1, Math.min(1, (speed - lastSpeed) / Math.max(dt, 0.001) / 60));
    nod += ((car.grounded ? -pull * 0.06 : 0) - nod) * Math.min(1, dt * 8);
    squashSpeed += (-squash * 260 - squashSpeed * 13) * dt;
    squash = Math.max(-0.2, Math.min(0.2, squash + squashSpeed * dt));
    const rattle = Math.min(1, Math.abs(speed) / 30) * 0.015 * Math.sin(spin * 1.7);
    rally.shell.position.y = squash + rattle;
    rally.shell.rotation.set(nod, 0, lean);
    lastSpeed = speed;

    // The whole car follows the ground on ramps and its path in the air.
    const front = groundAt(CITY, car.x + sin * 1.4, car.z + cos * 1.4, car.y + 0.5);
    const rear = groundAt(CITY, car.x - sin * 1.4, car.z - cos * 1.4, car.y + 0.5);
    const banked =
      groundAt(CITY, car.x + cos * 1.3, car.z - sin * 1.3, car.y + 0.5) -
      groundAt(CITY, car.x - cos * 1.3, car.z + sin * 1.3, car.y + 0.5);
    const tilt = car.grounded && !car.loop ? Math.atan2(banked, 2.6) : 0;
    bank += (tilt - bank) * Math.min(1, dt * 12);
    const incline = car.loop
      ? 0
      : car.grounded
        ? -Math.atan2(front - rear, 2.8)
        : Math.max(-0.5, Math.min(0.5, -car.vy * 0.022));
    slope += (incline - slope) * Math.min(1, dt * 12);
    // Starts quickly and settles gently.
    const turn = car.flip > 0 ? (1 - (1 - car.flip) ** 2) * Math.PI * 2 * car.flipDir : 0;
    rally.tumble.rotation.set(
      slope + (car.flipAxis === 'x' ? turn : 0),
      0,
      bank + (car.flipAxis === 'z' ? turn : 0),
    );

    spin += (speed * dt) / rally.wheelRadius;
    const aim = Math.max(
      -0.55,
      Math.min(0.55, -input.steer * 0.42 + (car.drifting ? Math.atan2(side, speed) : 0)),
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
    const ground = surfaceAt(car.x, car.z);
    const dust = car.y < terrainAt(car.x, car.z, car.y) + 0.6 ? DUST[ground] : undefined;
    if (dust && car.grounded && !reduceMotion && Math.random() < (Math.abs(speed) + slide) / 45) {
      const wheel = at(Math.random() < 0.5 ? 1.2 : -1.2, -1.6);
      const color = dust[Math.random() < 0.6 ? 0 : 1]!;
      const kick = { vx: spread(4) - sin * 3, vy: 2 + Math.random() * 3, vz: spread(4) - cos * 3 };
      puff({
        ...wheel,
        y: Math.max(car.y, SEA) + 0.3,
        ...kick,
        color,
        size: 0.4 + Math.random() * 0.6,
        life: 0.6,
        grows: true,
      });
    }
    const sliding = !dust && car.grounded && (car.drifting || slide > 7) && Math.abs(speed) + slide > 9;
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
  new MutationObserver(() => {
    sky.followTheme();
    showSky();
  }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  resize();

  /** One sound per kind of thing at a time, or a full strike would be a wall of noise. */
  const quietUntil: Record<string, number> = {};
  function clack(kind: CityProp['kind'], force: number) {
    const now = performance.now();
    if (now < (quietUntil[kind] ?? 0)) return;
    quietUntil[kind] = now + 45;
    if (METAL.has(kind)) play('clang', 0, force);
    else if (kind === 'pin' || kind === 'ball' || kind === 'letter') play(kind, 0, force);
    else play('crate', 0, force);
  }

  const axis = new Vector3(1, 0, 0);
  const turned = new Quaternion();
  // Only in test builds: puts the car anywhere, so every area can be checked.
  if (import.meta.env.MODE === 'test-drive') {
    Object.assign(window, {
      __car(x: number, y: number, z: number, heading: number) {
        car = { ...makeCar(x, z, heading), y };
        yaw = heading;
      },
      __where: () => ({ ...car }),
      __camera: () => camera.position.toArray(),
      __life: { traffic, crowd },
      __ids: () => PLACES.map((p) => p.id),
      __place: (id: string) => PLACES.find((p) => p.id === id),
      __target: () => games.target,
      __ball: () => games.ball.x,
      __football: () => games.football,
    });
  }

  checkAll(true);
  let last = performance.now();
  let left = 0;
  let frames = 0;
  let slow = 0;
  let pace = 1;
  let wasFlipping = false;
  let inLoop = false;
  let crashed = false;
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
      const bump = secrets.carry(car, STEP) ? 0 : stepCar(car, input, CITY, STEP);
      if (bump > 14) crashed = true;
      games.step(STEP, car);
      let knock = 0;
      stepProps(props, car, CITY, STEP, (prop, strength, byCar) => {
        if (byCar) knock = Math.max(knock, strength);
        if (byCar) onKnock(prop, props.indexOf(prop));
        if (strength > 2) games.smashed(prop);
        if (strength > 3) clack(prop.kind, Math.min(1, strength / 24));
      });
      stepProps(traffic, car, CITY, STEP, (_, strength, byCar) => {
        if (byCar) knock = Math.max(knock, strength);
        if (strength > 5) clack('bin', Math.min(1, strength / 30));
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
      if (prop.asleep) return;
      const mesh = view.propMeshes[i]!;
      mesh.position.set(prop.x, prop.y + (prop.kind === 'pin' ? 0.4 : 0), prop.z);
      const speed = Math.hypot(prop.vx, prop.vz);
      if (speed > 0.01) axis.set(prop.vz / speed, 0, -prop.vx / speed);
      if (TOPPLES.has(prop.kind)) {
        const fall = falls[i]!;
        if (!fall.tip) fall.axis.copy(axis);
        fall.tip = Math.min(1, fall.tip + dt * 3.5);
        fall.spin += speed * dt * 0.12;
        mesh.quaternion
          .setFromAxisAngle(UP, fall.spin)
          .multiply(turned.setFromAxisAngle(fall.axis, (fall.tip ** 2 * Math.PI) / 2))
          .multiply(turned.setFromAxisAngle(UP, prop.turn));
      } else if (speed > 0.01) mesh.rotateOnWorldAxis(axis, (speed * dt) / prop.radius);
      view.syncProp(prop);
    });
    while (spouts[0] && spouts[0].until < now) spouts.shift();
    for (const { x, y, z } of reduceMotion ? [] : spouts) {
      const speed = { vx: spread(5), vy: 15 + Math.random() * 5, vz: spread(5) };
      puff({
        x,
        y,
        z,
        ...speed,
        color: Math.random() < 0.3 ? '#ffffff' : '#5bb8ff',
        size: 0.5,
        life: 1.1,
        gravity: 26,
      });
    }
    if (!reduceMotion) view.updateWorld(now / 1000);

    if (driving) watchGround();
    if (driving) {
      if (secrets.update(now / 1000, sky.name === 'NIGHT', car)) {
        games.stop();
        say('BEAM ME UP');
      }
      const other = throughPortal(car);
      if (other !== undefined) {
        // The camera jumps along, so it looks like one long tunnel.
        eye.x += other - car.x;
        look.x += other - car.x;
        car.x = other;
        // The name of the area would cover the joke.
        area = areaAt(car.x, car.z);
        trail.length = 0;
        play('whoosh');
        say('IT WAS PAINT!');
      }
      showTips(dt);
    }
    drawCar(dt, input);
    moveCamera(dt);
    clearView();
    view.effects.update(dt * pace);
    if (!wasFlipping && car.flip > 0) play('whoosh');
    let trick: string | undefined;
    if (inLoop && !car.loop) {
      trick = 'LOOP';
      say('LOOP!');
    }
    inLoop = Boolean(car.loop);
    if (wasFlipping && car.flip === 0)
      say((trick = car.flipAxis === 'z' ? 'BARREL ROLL' : car.flipDir > 0 ? 'FRONT FLIP' : 'BACK FLIP'));
    wasFlipping = car.flip > 0;
    if (driving && !games.open) games.update(dt * pace, now / 1000, { trick, crashed });
    crashed = false;
    meter.style.scale = `${car.boost.toFixed(3)} 1`;
    meter.classList.toggle('is-low', car.boost < 0.15);
    for (const sign of view.signs) {
      sign.rotation.y = Math.atan2(camera.position.x - sign.position.x, camera.position.z - sign.position.z);
    }
    // The city goes on behind the start panel too.
    const calm = reduceMotion;
    stepTraffic(traffic, car, dt * pace, Math.random, ({ x, z }) => {
      if (driving && Math.hypot(x - car.x, z - car.z) < 40) play('beep');
    });
    stepCrowd(crowd, car, dt * pace, ({ cat }) => driving && play(cat ? 'meow' : 'hop'));
    if (Math.hypot(car.vx, car.vz) > 4 && life.scareBirds(car.x, car.z, 12)) play('flutter');
    view.updateBuildings(
      dt * pace,
      driving ? car : START_VIEW,
      calm,
      (i) => {
        if (driving) play('hello', i % 5);
      },
      camera.position,
    );
    life.update(dt * pace, now / 1000);
    traffic.forEach((c, i) => sky.setBeam(i, c.x, c.y - c.radius, c.z, c.heading, !c.knocked));
    const inTunnel = inCut(car.x, car.z) && covered(car.z) && car.y < 4;
    const newSky = sky.update(dt, now / 1000, driving ? car : START_VIEW, {
      running: driving,
      inside: inTunnel,
      calm,
    });
    if (newSky) showSky();
    if (driving) {
      const place = games.active ? undefined : now < picked.until ? picked.place : placeNear(car.x, car.z);
      const game = games.signNear(car.x, car.z);
      if (game !== offer) showOffer(game);
      if (!game && (place !== near || (place && !card.classList.contains('is-up')))) showPlace(place);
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
            rain: sky.raining && !inTunnel,
            gravel: DUST[surfaceAt(car.x, car.z)] !== undefined,
          },
          dt,
        );
      }
      if (frames % 3 === 0) drawMap(smallMap);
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
