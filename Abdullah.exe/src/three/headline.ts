import {
  AmbientLight,
  BackSide,
  BasicShadowMap,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShadowMaterial,
  Vector2,
  WebGLRenderer,
} from 'three';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import fontData from '../assets/space-grotesk-bold.json';
import { drop, makeLetter, smash, step, type Letter, type World } from '../lib/letters';
import { play } from '../ui/sound';

const SIDES = ['#fbff48', '#ff70a6', '#33ff57', '#3b82f6', '#ff9f1c', '#ff2a2a', '#a855f7'];
const FOV = 28;
const font = new Font(fontData as unknown as FontData);
const ASCENT = fontData.ascender / fontData.resolution;
const LINE = (fontData.ascender - fontData.descender) / fontData.resolution;

interface Block {
  letter: Letter;
  group: Group;
  face: MeshBasicMaterial;
  side: MeshLambertMaterial;
  neon: string;
  outlined: boolean;
}

/** Finds where the browser drew each letter, so the 3D ones land in exactly the same place. */
function measure(title: HTMLElement) {
  const found: { char: string; box: DOMRect; size: number; outlined: boolean }[] = [];
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    const outlined = node.parentElement !== title;
    const size = parseFloat(getComputedStyle(node.parentElement ?? title).fontSize);
    for (let i = 0; i < text.length; i++) {
      if (!text[i]?.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      found.push({ char: text[i]!.toUpperCase(), box: range.getBoundingClientRect(), size, outlined });
    }
  }
  return found;
}

/** Replaces the flat headline with 3D letters that can be smashed, dragged and thrown. */
export function startHeadline(section: HTMLElement, title: HTMLElement, canvas: HTMLCanvasElement) {
  const phone = window.matchMedia('(pointer: coarse)').matches;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = BasicShadowMap; // Hard edges, like every other shadow on the site.

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 10, 10000);
  const sun = new DirectionalLight('#ffffff', 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(1024);
  scene.add(new AmbientLight('#ffffff', 1.6), sun, sun.target);
  const shade = new ShadowMaterial({ opacity: 1 });
  const wall = new Mesh(new PlaneGeometry(1, 1), shade);
  wall.receiveShadow = true;
  scene.add(wall);
  const outline = new MeshBasicMaterial({ side: BackSide });

  const world: World = { left: 0, right: 0, floor: 0, mouse: null };
  const light = { x: -0.35, y: 0.5 };
  let blocks: Block[] = [];

  function paint() {
    const css = getComputedStyle(document.documentElement);
    const line = css.getPropertyValue('--line').trim();
    outline.color.set(line);
    shade.color.set(css.getPropertyValue('--side').trim());
    const ink = css.getPropertyValue('--ink').trim();
    const paper = css.getPropertyValue('--paper').trim();
    const dark = document.documentElement.dataset.theme === 'dark';
    // On the light theme the first line has neon faces: black ones would melt into their black shadow.
    for (const { face, side, neon, outlined } of blocks) {
      face.color = new Color(outlined ? paper : dark ? ink : neon);
      side.color = new Color(outlined || dark ? neon : '#2b2b2b');
    }
  }

  function build() {
    const box = section.getBoundingClientRect();
    const { width, height } = box;
    renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // At this distance one unit at z = 0 is exactly one CSS pixel.
    camera.position.z = height / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.updateProjectionMatrix();
    wall.scale.set(width * 1.5, height * 1.5, 1);
    Object.assign(world, { left: -width / 2, right: width / 2, floor: -height / 2 + 6 });
    const span = Math.max(width, height) * 0.7;
    Object.assign(sun.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 1,
      far: 5000,
    });
    sun.shadow.camera.updateProjectionMatrix();

    const old = blocks;
    blocks = measure(title).map(({ char, box: at, size, outlined }, i) => {
      const depth = size * 0.22;
      const options = { font, size, depth, curveSegments: phone ? 5 : 9 };
      const geometry = new TextGeometry(char, options);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      const middle = [(min.x + max.x) / 2, (min.y + max.y) / 2, depth / 2] as const;
      const rim = size * 0.018;
      const hull = new TextGeometry(char, {
        ...options,
        bevelEnabled: true,
        bevelSize: rim,
        bevelThickness: rim,
        bevelSegments: 1,
      });
      for (const g of [geometry, hull]) g.translate(-middle[0], -middle[1], -middle[2]);

      const neon = SIDES[i % SIDES.length]!;
      const face = new MeshBasicMaterial();
      const side = new MeshLambertMaterial();
      const body = new Mesh(geometry, [face, side]);
      body.castShadow = true;
      const group = new Group().add(body, new Mesh(hull, outline));
      scene.add(group);

      const baseline = at.top + (at.height - LINE * size) / 2 + ASCENT * size;
      const x = at.left - box.left - width / 2 + middle[0];
      const y = height / 2 - (baseline - box.top) + middle[1];
      const letter = makeLetter(x, y, size * 0.36);
      const before = old[i]?.letter;
      // A resize keeps letters where they are. The first time, they fall in from above.
      if (before) Object.assign(letter, { ...before, home: letter.home, radius: letter.radius });
      else Object.assign(letter, { y: y + height * 0.8 + i * 70, rz: (i % 3) - 1, rx: 1.2 });
      return { letter, group, face, side, neon, outlined };
    });
    for (const { group, face, side } of old) {
      scene.remove(group);
      face.dispose();
      side.dispose();
      group.traverse((child) => child instanceof Mesh && child.geometry.dispose());
    }
    paint();
  }

  /** Page position to scene position, on the plane the letters stand on. */
  function toScene(event: PointerEvent) {
    const box = section.getBoundingClientRect();
    return { x: event.clientX - box.left - box.width / 2, y: box.height / 2 - (event.clientY - box.top) };
  }
  const raycaster = new Raycaster();
  function letterAt(point: { x: number; y: number }) {
    raycaster.setFromCamera(new Vector2(point.x / world.right, point.y / (canvas.clientHeight / 2)), camera);
    const hit = raycaster.intersectObjects(blocks.map((b) => b.group))[0]?.object.parent;
    return blocks.find((b) => b.group === hit)?.letter;
  }

  let grab: { letter: Letter; dx: number; dy: number; startX: number; startY: number; at: number } | null =
    null;

  function smashAll({ x, y }: { x: number; y: number }) {
    play('smash');
    const letters = blocks.map((b) => b.letter);
    smash(letters, x, y - 20, Math.max(canvas.clientWidth * 0.45, 260));
  }

  section.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || (event.target instanceof Element && event.target.closest('a, button'))) return;
    const point = toScene(event);
    const letter = letterAt(point);
    if (!letter) {
      // Small letters are hard to hit with a finger, so the whole headline counts.
      const { left, right, top, bottom } = title.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x > left && x < right && y > top && y < bottom) smashAll(point);
      return;
    }
    event.preventDefault();
    grab = {
      letter,
      dx: letter.x - point.x,
      dy: letter.y - point.y,
      startX: point.x,
      startY: point.y,
      at: event.timeStamp,
    };
    Object.assign(letter, { held: true, vx: 0, vy: 0 });
  });
  window.addEventListener('pointermove', (event) => {
    const point = toScene(event);
    if (event.pointerType === 'mouse') {
      if (Math.abs(point.y) < canvas.clientHeight / 2) busyUntil = performance.now() + 700;
      world.mouse = Math.abs(point.y) < canvas.clientHeight ? point : null;
      light.x = -point.x / canvas.clientWidth;
      light.y = -point.y / canvas.clientHeight;
      if (!grab) section.dataset.cursor = letterAt(point) ? 'SMASH' : '';
    }
    if (!grab) return;
    const { letter } = grab;
    const dt = Math.max((event.timeStamp - grab.at) / 1000, 0.004);
    grab.at = event.timeStamp;
    const x = point.x + grab.dx;
    const y = point.y + grab.dy;
    letter.vx = letter.vx * 0.6 + ((x - letter.x) / dt) * 0.4;
    letter.vy = letter.vy * 0.6 + ((y - letter.y) / dt) * 0.4;
    Object.assign(letter, { x, y, z: 60 });
  });
  const letGo = (event: PointerEvent) => {
    if (!grab) return;
    const point = toScene(event);
    const { letter, startX, startY } = grab;
    grab = null;
    letter.vx = Math.max(-2500, Math.min(2500, letter.vx));
    letter.vy = Math.max(-2500, Math.min(2500, letter.vy));
    drop(letter);
    const clicked = event.type === 'pointerup' && Math.hypot(point.x - startX, point.y - startY) < 8;
    if (clicked) smashAll(point);
  };
  window.addEventListener('pointerup', letGo);
  window.addEventListener('pointercancel', letGo);
  document.documentElement.addEventListener('pointerleave', () => (world.mouse = null));

  let last = 0;
  let busyUntil = 0;
  let visible = true;
  let frame = 0;
  function draw(now: number) {
    // Resting letters only bob a little: half of the frames is enough and saves the battery.
    const resting = now > busyUntil && !grab;
    if (resting && now - last < 30) {
      frame = requestAnimationFrame(draw);
      return;
    }
    frame = 0;
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    const letters = blocks.map((b) => b.letter);
    if (letters.some((l) => l.loose || l.held)) busyUntil = now + 500;
    // Two small steps keep fast letters from jumping through each other.
    step(letters, world, dt / 2);
    step(letters, world, dt / 2);
    blocks.forEach(({ letter, group }, i) => {
      const bob = letter.loose || letter.held ? 0 : Math.sin(now / 700 + i * 0.6) * 3;
      group.position.set(letter.x, letter.y + bob, letter.z + letter.radius * 0.7);
      group.rotation.set(letter.rx, letter.ry, letter.rz);
    });
    sun.position.x += (light.x * 1100 - sun.position.x) * 0.08;
    sun.position.y += (light.y * 900 + 250 - sun.position.y) * 0.08;
    sun.position.z = 900;
    renderer.render(scene, camera);
    if (visible) frame = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    if (visible && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }).observe(section);

  let timer = 0;
  new ResizeObserver(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(build, 120);
  }).observe(section);
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  build();
}
