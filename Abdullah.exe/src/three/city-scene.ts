import {
  AmbientLight,
  BackSide,
  BasicShadowMap,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Fog,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  Shape,
  SRGBColorSpace,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from 'three';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import fontData from '../assets/space-grotesk-bold.json';
import {
  CELL,
  CITY,
  HALL,
  PARKS,
  PLACES,
  SLAB,
  TREES,
  screenOf,
  type CityProp,
  type Place,
} from '../data/city';
import type { Color as ColorName } from '../data/projects';
import { BEND_DASHES, WORLD_BRICKS, type Brick } from '../data/world';
import { makeBuildings } from './buildings';
import { makeEffects } from './effects';
import { makeRallyCar } from './rally-car';
import { makeStreet } from './street-models';
import { makeWorld } from './world-scene';
import { makeSky } from './sky';

export const NEON: Record<ColorName, string> = {
  yellow: '#fbff48',
  pink: '#ff70a6',
  blue: '#3b82f6',
  green: '#33ff57',
  purple: '#a855f7',
  orange: '#ff9f1c',
  red: '#ff2a2a',
};
const BLACK = '#121212';
const WHITE = '#fffdf5';
const RIM = 0.16;
const font = new Font(fontData as unknown as FontData);
const unit = new BoxGeometry(1, 1, 1);

/** A block of the city. `owner` is the id of the building it belongs to. */
type CityBrick = Brick & { owner?: string; round?: boolean };

/** All the blocks that never move. They are drawn together, which keeps phones fast. */
export function bricks(): CityBrick[] {
  const list: CityBrick[] = [];
  let owner: string | undefined;
  const add = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0) =>
    list.push({ x, y: y + h / 2, z, w, h, d, color, turn, ...(owner && { owner }) });

  for (let cx = -3; cx <= 3; cx++) {
    for (let cz = -3; cz <= 3; cz++) {
      const x = cx * CELL;
      const z = cz * CELL;
      const park = PARKS.find((p) => p.x === x && p.z === z);
      const plaza = cx === 0 && cz === 0;
      const color = plaza ? NEON.yellow : park ? NEON.green : 'surface';
      list.push({ x, y: 0.06, z, w: SLAB, h: 0.12, d: SLAB, color, round: true });
    }
  }
  // Dashes in the middle of every road, and around the four corners of the city.
  const dash = (x: number, z: number, turn = 0) =>
    list.push({ x, y: 0.03, z, w: 0.5, h: 0.04, d: 2.6, color: WHITE, flat: true, turn });
  const LAST = CELL * 3.5;
  for (let road = -LAST; road <= LAST; road += CELL) {
    for (let block = -3; block <= 3; block++) {
      for (let i = -2; i <= 2; i++) {
        const along = block * CELL + i * 6;
        if (Math.abs(road) === LAST && Math.abs(along) > LAST - 12) continue;
        dash(road, along);
        dash(along, road, Math.PI / 2);
      }
    }
  }
  for (const { x, z, turn } of BEND_DASHES) dash(x, z, turn);
  for (const { x, z } of TREES) {
    add(x, 0, z, 1.2, 3, 1.2, '#8a4b20');
    add(x, 2.6, z, 4.2, 2.6, 4.2, '#1fa83a', 0.2);
    add(x, 5, z, 2.8, 2.2, 2.8, NEON.green, -0.3);
  }
  for (let i = 0; i < 24; i++) {
    const angle = i * 2.4;
    const far = 50 + ((i * 67) % 170);
    const x = Math.sin(angle) * far;
    const z = Math.cos(angle) * far;
    const y = 30 + ((i * 13) % 16);
    add(x, y, z, 16, 4, 8, 'cloud');
    add(x + 2, y + 3.4, z, 8, 4, 6, 'cloud');
  }
  for (const place of PLACES) {
    owner = place.id;
    if (place.landmark) landmark(place, add);
    else {
      const { x, z, size, height, color, shape } = place;
      add(x, height, z, size * 2 + 0.8, 0.6, size * 2 + 0.8, shape === 'mobile' ? NEON[color] : WHITE);
      dress(place, add);
      if (place.hall) {
        add(x, HALL, z, size * 2, height - HALL, size * 2, NEON[color]);
        for (const side of [-1, 1]) {
          add(x + side * (size - 0.5), 0, z, 1, HALL, size * 2, NEON[color]);
          add(x + side * (size - 0.5), 0, z, 1.3, 0.9, size * 2 + 0.3, BLACK);
          // Lit strips on the ceiling, a frame around the door and arrows on the floor.
          add(x + side * 4.4, HALL - 0.35, z, 0.7, 0.3, size * 2 - 1, 'window');
          add(x, HALL - 1, z + side * size, size * 2 + 0.3, 1.2, 0.8, BLACK);
          for (let i = -2; i <= 2; i++) {
            const arrow = {
              y: 0.16,
              z: z + i * 2.6,
              w: 0.6,
              h: 0.06,
              d: 2.4,
              color: NEON.yellow,
              flat: true,
            };
            list.push({ ...arrow, x: x + side * 0.75, turn: side * -0.75 });
          }
        }
        continue;
      }
      add(x, 0, z, size * 2, height, size * 2, shape === 'mobile' ? '#26242e' : NEON[color]);
      if (shape === 'mobile') continue;
      add(x, 0, z, size * 2 + 0.3, 0.9, size * 2 + 0.3, BLACK);
      // Doors and windows go straight through, so every side of the building gets them.
      const through = size * 2 + 0.34;
      add(x, 0, z, 2.6, 3, through, BLACK);
      add(x, 0, z, through, 3, 2.6, BLACK);
    }
  }
  return [...list, ...WORLD_BRICKS];
}

type AddBrick = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  turn?: number,
) => void;

/** What makes a shop a shop and an arcade an arcade. Everything hangs above the roofs of the cars. */
function dress({ x, z, size, height, color, shape, hall, image }: Place, add: AddBrick) {
  const wide = size * 2;
  const { y, tall } = screenOf({ size, height, shape });
  const base = hall ? HALL + 0.5 : 3.6;
  const free = (image ? y - tall / 2 : height) - base;
  /** The same thing on all four walls. `at` runs along the wall, `out` is how far it sticks out in total. */
  const around = (at: number, low: number, w: number, h: number, out: number, paint: string) => {
    add(x + at, low, z, w, h, wide + out, paint);
    add(x, low, z + at, wide + out, h, w, paint);
  };
  const windows = (from: number, step: number, w: number, columns: number[]) => {
    for (let low = from; low + 1.4 < base + free - 0.3; low += step) {
      for (const at of columns) around(at * size, low, w, 1.4, 0.24, 'window');
    }
  };
  if (shape === 'web') {
    // A shop: striped awnings over the door, and a window for every floor.
    const stripe = wide / 8;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const at = (i - 3.5) * stripe;
        const paint = i % 2 ? WHITE : color === 'red' ? NEON.blue : NEON.red;
        add(x + at, base - 0.1, z + side * (size + 0.8), stripe, 0.55, 1.6, paint);
        add(x + side * (size + 0.8), base - 0.1, z + at, 1.6, 0.55, stripe, paint);
      }
    }
    windows(base + 1, 2.3, 1.9, [-0.66, 0, 0.66]);
  }
  if (shape === 'ai') {
    // A server tower: racks between dark shelves, lights up the corners and antennas on top.
    for (let low = base + 0.2; low < base + free - 0.5; low += 1.15) {
      add(x, low, z, wide + 0.5, 0.3, wide + 0.5, BLACK);
      for (const at of [-0.7, -0.45, -0.2]) around(at * size, low + 0.5, 0.7, 0.4, 0.3, 'window');
      around(0.6 * size, low + 0.5, 2, 0.34, 0.3, NEON[color === 'green' ? 'blue' : 'green']);
    }
    for (const [sx, sz] of [
      [-1, 1],
      [1, -1],
    ] as const) {
      const mast = hall ? 2.6 : 5;
      add(x + sx * (size - 0.7), height + 0.6, z + sz * (size - 0.7), 0.4, mast, 0.4, BLACK);
      add(x + sx * (size - 0.7), height + 0.6 + mast, z + sz * (size - 0.7), 0.9, 0.9, 0.9, NEON.red);
    }
  }
  if (shape === 'hardware') {
    // A workshop: two chimneys, and pipes that run around the walls. The gears are in buildings.ts.
    for (const side of [-1, 1]) {
      const [cx, cz] = [x + side * (size - 0.7), z - size + 0.7];
      add(cx, base, cz, 2.1, height - base + 4 + side, 2.1, '#8d8a99');
      add(cx, height + 4 + side, cz, 2.6, 0.8, 2.6, BLACK);
    }
    add(x, base + free - 0.75, z, wide + 0.9, 0.45, wide + 0.9, NEON.orange);
  }
  if (shape === 'games') {
    // An arcade cabinet: a lit sign on top and a panel with buttons.
    add(x, height - 2.7, z, wide + 1.8, 2.3, wide + 1.8, BLACK);
    for (let i = 0; i < 6; i++) {
      const at = ((i - 2.5) / 3) * size;
      const paint = i % 2 ? NEON.pink : 'window';
      for (const side of [-1, 1]) {
        add(x + at, height - 1.95, z + side * (size + 0.8), 0.8, 0.8, 0.5, paint);
        add(x + side * (size + 0.8), height - 1.95, z + at, 0.5, 0.8, 0.8, paint);
      }
    }
    add(x, base + 0.1, z, wide + 2.8, 0.6, wide + 2.8, BLACK);
    for (const side of [-1, 1]) {
      [NEON.red, NEON.yellow, NEON.green].forEach((paint, i) => {
        const at = (0.2 + i * 0.25) * size;
        add(x + at, base + 0.7, z + side * (size + 0.75), 0.9, 0.35, 0.9, paint);
        add(x + side * (size + 0.75), base + 0.7, z - at, 0.9, 0.35, 0.9, paint);
      });
    }
    windows(base + 1.5, 2.3, 1.6, [-0.7, -0.35, 0, 0.35, 0.7]);
  }
  if (shape === 'mobile') {
    // A phone: the picture fills the front, with a camera on top and the line at the bottom.
    around(0, y + tall / 2 - 1.1, 2.6, 0.7, 0.7, BLACK);
    around(0, 1, 3.4, 0.35, 0.3, WHITE);
    for (const low of [height * 0.62, height * 0.5]) around(size - 0.35, low, 0.5, 1.3, 0.8, NEON[color]);
  }
}

/** The site's own pages. Each one looks like what is inside. */
function landmark({ landmark: kind, x, z }: Place, add: AddBrick) {
  if (kind === 'contact') {
    add(x, 0, z, 4, 3, 4, BLACK);
    add(x, 3, z, 10, 6, 10, NEON.yellow);
    add(x, 6.4, z, 6, 0.7, 10.3, BLACK);
    add(x, 6.4, z, 10.3, 0.7, 6, BLACK);
    add(x + 5.6, 6, z, 0.7, 5, 0.7, BLACK);
    add(x + 5.6, 9.6, z + 1.2, 0.5, 1.8, 3, NEON.red);
  }
  if (kind === 'about') {
    add(x, 0, z, 9.6, 9, 9.6, NEON.pink);
    for (const s of [-2.2, 2.2]) {
      add(x + s, 4.6, z, 1.6, 2, 9.9, BLACK);
      add(x, 4.6, z + s, 9.9, 2, 1.6, BLACK);
    }
    add(x, 1.8, z, 4.4, 0.9, 9.9, BLACK);
    add(x, 1.8, z, 9.9, 0.9, 4.4, BLACK);
    add(x, 8.4, z, 10.4, 1.8, 10.4, BLACK);
  }
  if (kind === 'skills') {
    const colors = Object.values(NEON);
    add(x, 0, z, 10, 1.5, 10, BLACK);
    for (let i = 0; i < 9; i++) {
      add(
        x + ((i % 3) - 1) * 3.2,
        1.5,
        z + (Math.floor(i / 3) - 1) * 3.2,
        2.7,
        3 + ((i * 5) % 9) * 0.6,
        2.7,
        colors[i % 7]!,
      );
    }
  }
  if (kind === 'logs') {
    [NEON.yellow, NEON.pink, NEON.blue, NEON.green].forEach((color, i) =>
      add(x + (1.5 - i) * 2.5, 0, z, 2.5, 2.4 + i * 2.2, 10, color),
    );
  }
  if (kind === 'work') {
    add(x, 0, z, 10, 3.6, 10, NEON.orange);
    add(x + 0.4, 3.6, z, 7.6, 3.2, 7.6, NEON.blue, 0.4);
    add(x, 6.8, z, 5.4, 2.8, 5.4, NEON.pink, -0.3);
  }
  if (kind === 'cv') {
    add(x, 0, z, 10, 1.2, 10, NEON.red);
    add(x, 1.2, z, 7.4, 8.6, 2.4, WHITE);
    add(x + 1.6, 7.6, z, 2.6, 1, 2.8, BLACK);
    for (let i = 0; i < 4; i++) add(x, 2.4 + i * 1.2, z, 5.6, 0.4, 2.8, BLACK);
  }
  if (kind === 'home') {
    add(x, 0, z, 9.6, 6, 9.6, NEON.purple);
    add(x, 0, z, 3, 4.2, 10, BLACK);
    add(x, 6, z, 11, 1.5, 11, WHITE);
    add(x, 7.5, z, 7, 1.5, 7, WHITE);
    add(x + 3.4, 6, z + 2, 1.6, 5, 1.6, NEON.red);
  }
}

/** Splits a long name over lines, so signs stay about as wide as their building. */
function signLines(name: string) {
  const lines: string[] = [];
  for (const word of name.toUpperCase().split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length < 12) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Reads a picture at a small size: 29 full screenshots would fill a phone's graphics memory. */
async function smallTexture(file: string, upright = false) {
  const image = new Image();
  image.src = `/Assets/images/${encodeURIComponent(file)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  const [w, h] = upright ? [320, 432] : [512, 288];
  canvas.width = w;
  canvas.height = h;
  const scale = Math.max(w / image.width, h / image.height);
  canvas
    .getContext('2d')!
    .drawImage(image, (w - image.width * scale) / 2, 0, image.width * scale, image.height * scale);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** A pavement of size 1 with round corners. */
function pavement() {
  const r = 3.4 / SLAB;
  const outline = new Shape();
  [0, 1, 2, 3].forEach((i) => {
    const angle = (i * Math.PI) / 2;
    const [x, y] = [
      [0.5 - r, 0.5 - r],
      [r - 0.5, 0.5 - r],
      [r - 0.5, r - 0.5],
      [0.5 - r, r - 0.5],
    ][i]!;
    outline.absarc(x!, y!, r, angle, angle + Math.PI / 2, false);
  });
  return new ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false, curveSegments: 6 })
    .translate(0, 0, -0.5)
    .rotateX(-Math.PI / 2);
}

export function makeScene(canvas: HTMLCanvasElement, props: CityProp[], phone: boolean) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = BasicShadowMap;
  const scene = new Scene();
  const camera = new PerspectiveCamera(55, 1, 0.5, 420);
  const fog = new Fog('#fff', 100, 330);
  scene.fog = fog;
  scene.background = new Color();

  const sun = new DirectionalLight('#ffffff', 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 220 });
  sun.shadow.normalBias = 0.1;
  const ambient = new AmbientLight('#ffffff', 1.5);
  scene.add(ambient, sun, sun.target);

  const outline = new MeshBasicMaterial({ side: BackSide });
  const lit = new Map<string, MeshLambertMaterial>();
  const material = (color: string) => {
    let found = lit.get(color);
    if (!found) lit.set(color, (found = new MeshLambertMaterial({ color })));
    return found;
  };
  /** One movable block with a black edge. */
  const block = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0) => {
    const body = new Mesh(unit, material(color));
    body.scale.set(w, h, d);
    body.castShadow = true;
    const hull = new Mesh(unit, outline);
    hull.scale.set(w + RIM, h + RIM, d + RIM);
    const group = new Group().add(body, hull);
    group.position.set(x, y, z);
    return group;
  };

  const world = makeWorld(scene, outline);

  const list = bricks();
  const pose = new Object3D();
  const put = (
    mesh: InstancedMesh,
    i: number,
    b: CityBrick,
    rim: number,
    by = 1,
    twist = 0,
    lift = 0,
    at?: Place,
  ) => {
    pose.position.set(b.x, b.y * by + lift, b.z);
    if (at && twist) {
      const [dx, dz] = [b.x - at.x, b.z - at.z];
      pose.position.x = at.x + dx * Math.cos(twist) + dz * Math.sin(twist);
      pose.position.z = at.z - dx * Math.sin(twist) + dz * Math.cos(twist);
    }
    pose.rotation.set(b.tilt ?? 0, (b.turn ?? 0) + twist, 0);
    pose.scale.set(b.w + rim, b.h * by + rim, b.d + rim);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  };
  const sets = [list.filter((b) => !b.round), list.filter((b) => b.round)].map((all, n) => {
    const solid = all.filter((b) => !b.flat);
    const shape = n ? pavement() : unit;
    const walls = new InstancedMesh(shape, new MeshLambertMaterial(), all.length);
    const edges = new InstancedMesh(shape, outline, solid.length);
    walls.castShadow = walls.receiveShadow = true;
    all.forEach((b, i) => put(walls, i, b, 0));
    solid.forEach((b, i) => put(edges, i, b, RIM * 2));
    scene.add(walls, edges);
    return { all, solid, walls, edges };
  });

  for (const ramp of CITY.ramps) {
    const side = new Shape();
    // Goes far down, so no ramp floats where the ground drops away.
    side.moveTo(-ramp.d, 0);
    side.lineTo(-ramp.d, -6);
    side.lineTo(ramp.d, -6);
    side.lineTo(ramp.d, ramp.top);
    side.closePath();
    const wedge = new ExtrudeGeometry(side, { depth: ramp.w * 2, bevelEnabled: false });
    // Drawn in x and y, then turned so it climbs along +z.
    wedge.translate(0, 0, -ramp.w).rotateY(-Math.PI / 2);
    const mesh = new Mesh(wedge, material(NEON.orange));
    mesh.castShadow = true;
    mesh.position.set(ramp.x, 0.02, ramp.z);
    mesh.rotation.y = (ramp.dir * Math.PI) / 2;
    const hull = new Mesh(wedge, outline);
    hull.scale.set(1 + RIM / ramp.w, 1 + (RIM * 1.5) / ramp.top, 1 + RIM / ramp.d);
    mesh.add(hull);
    scene.add(mesh);
  }

  const signFace = new MeshBasicMaterial();
  const signs = PLACES.map((spot) => {
    const group = new Group();
    const lines = signLines(spot.name);
    lines.forEach((text, i) => {
      const geometry = new TextGeometry(text, { font, size: 2, depth: 0.7, curveSegments: 3 });
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      geometry.translate(-(min.x + max.x) / 2, (lines.length - 1 - i) * 2.2, -0.35);
      group.add(new Mesh(geometry, [signFace, material(NEON[spot.color])]));
    });
    const width = Math.max(...lines.map((l) => l.length)) * 1.45;
    group.scale.setScalar(Math.min(1.5, (spot.size * 2.4) / width));
    group.position.set(spot.x, spot.height + (spot.landmark ? 3.4 : 7.2), spot.z);
    scene.add(group);
    return group;
  });

  // Every project shows its picture on all four walls. Pictures load once the car gets near.
  const screens = PLACES.filter((p) => p.image).map((spot) => {
    const { width, tall: height, y } = screenOf(spot);
    const picture = new MeshBasicMaterial({ color: '#2b2b2b' });
    const frame = material(BLACK);
    const mesh = new Mesh(new BoxGeometry(width, height, width), [
      picture,
      picture,
      frame,
      frame,
      picture,
      picture,
    ]);
    mesh.position.set(spot.x, y, spot.z);
    scene.add(mesh);
    if (spot.hall) {
      // The same picture on both walls inside.
      for (const side of [-1, 1]) {
        const inner = new Mesh(new BoxGeometry(0.2, 5, 8.9), [picture, picture, frame, frame, frame, frame]);
        inner.position.set(spot.x + side * (spot.size - 1.1), 3.4, spot.z);
        scene.add(inner);
      }
    }
    return { spot, picture, mesh, asked: false };
  });
  function loadScreens(x: number, z: number) {
    for (const screen of screens) {
      if (screen.asked || Math.hypot(screen.spot.x - x, screen.spot.z - z) > 110) continue;
      screen.asked = true;
      smallTexture(screen.spot.image!, screen.spot.shape === 'mobile').then(
        (texture) => {
          screen.picture.map = texture;
          screen.picture.color.set('#ffffff');
          screen.picture.needsUpdate = true;
        },
        (error: unknown) => console.warn(`The picture of ${screen.spot.name} did not load:`, error),
      );
    }
  }

  const ball = new IcosahedronGeometry(1, 1);
  const pin = new CylinderGeometry(0.45, 0.62, 2.4, 8);
  const street = makeStreet(scene, props, outline, (p) => NEON[p.color]);
  const propMeshes: Object3D[] = props.map((prop) => {
    const handle = street.handles.get(prop);
    if (handle) return handle;
    let group: Group;
    const color = NEON[prop.color];
    if (prop.kind === 'crate') group = block(1.7, 1.7, 1.7, color);
    else {
      let shape: BufferGeometry;
      let look: Material | Material[] = material(prop.kind === 'pin' ? WHITE : color);
      if (prop.kind === 'letter') {
        shape = new TextGeometry(prop.char!, { font, size: 3, depth: 1, curveSegments: 4 }).center();
        // Text faces +z. The car looks at its back, so turn the letters round.
        shape.rotateY(Math.PI);
        look = [material(color), material(BLACK)];
      } else shape = prop.kind === 'ball' ? ball : pin;
      const body = new Mesh(shape, look);
      body.castShadow = true;
      if (prop.kind === 'ball') body.scale.setScalar(prop.radius);
      group = new Group().add(body);
      if (prop.kind !== 'letter') {
        const hull = new Mesh(shape, outline);
        hull.scale.copy(body.scale).multiplyScalar(1.1);
        group.add(hull);
      }
    }
    scene.add(group);
    return group;
  });

  /** Which blocks each building is made of. */
  const parts = new Map(
    PLACES.map(({ id }) => {
      const own = (from: CityBrick[]) => from.flatMap((b, i) => (b.owner === id ? [i] : []));
      return [id, { walls: own(sets[0]!.all), edges: own(sets[0]!.solid) }];
    }),
  );
  const rally = makeRallyCar(outline, font);
  scene.add(rally.car);
  const buildings = makeBuildings(scene, outline, PLACES, (spot, by, twist, lift) => {
    const { all, solid, walls, edges } = sets[0]!;
    const own = parts.get(spot.id)!;
    for (const i of own.walls) put(walls, i, all[i]!, 0, by, twist, lift, spot);
    for (const i of own.edges) put(edges, i, solid[i]!, RIM * 2, by, twist, lift, spot);
    walls.instanceMatrix.needsUpdate = edges.instanceMatrix.needsUpdate = true;
    const screen = screens.find((s) => s.spot === spot);
    if (!screen) return;
    screen.mesh.scale.y = by;
    screen.mesh.position.y = screenOf(spot).y * by + lift;
    screen.mesh.rotation.y = twist;
  });
  const effects = makeEffects(scene, phone);

  // More than white, so windows shine at night.
  const shine = new Color('#ffd84a').multiplyScalar(2.4);
  function paint(dark: boolean) {
    outline.color.set(dark ? '#000000' : BLACK);
    signFace.color.set(dark ? WHITE : BLACK);
    world.paint(dark);
    const themed: Record<string, string> = dark
      ? { surface: '#565078', cloud: '#4a3a78' }
      : { surface: '#e9e6da', cloud: '#ffffff', window: WHITE };
    for (const { all, walls } of sets) {
      all.forEach((b, i) =>
        walls.setColorAt(i, dark && b.color === 'window' ? shine : new Color(themed[b.color] ?? b.color)),
      );
      walls.instanceColor!.needsUpdate = true;
    }
  }
  const lamps = props.filter((p) => p.kind === 'lamp');
  const sky = makeSky(scene, camera, ambient, sun, fog, lamps.length, phone, paint);
  paint(sky.name === 'NIGHT');

  return {
    renderer,
    scene,
    camera,
    rally,
    effects,
    propMeshes,
    syncProp: street.sync,
    updateWorld: world.update,
    updateBuildings: buildings.update,
    pokeBuilding: buildings.poke,
    signs,
    sky,
    lamps,
    outline,
    loadScreens,
  };
}
