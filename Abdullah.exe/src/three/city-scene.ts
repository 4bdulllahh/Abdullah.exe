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
  PlaneGeometry,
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
import { CELL, CITY, HALF, PARKS, PLACES, SLAB, TREES, type CityProp, type Place } from '../data/city';
import type { Color as ColorName } from '../data/projects';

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

interface Brick {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  /** A colour, or 'surface' and 'cloud' for the ones that follow the theme. */
  color: string;
  turn?: number;
  flat?: boolean;
}

/** All the blocks that never move. They are drawn together, which keeps phones fast. */
function bricks() {
  const list: Brick[] = [];
  const add = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0) =>
    list.push({ x, y: y + h / 2, z, w, h, d, color, turn });

  for (let cx = -3; cx <= 3; cx++) {
    for (let cz = -3; cz <= 3; cz++) {
      const x = cx * CELL;
      const z = cz * CELL;
      const park = PARKS.find((p) => p.x === x && p.z === z);
      const plaza = cx === 0 && cz === 0;
      add(x, 0, z, SLAB, 0.12, SLAB, plaza ? NEON.yellow : park ? NEON.green : 'surface');
      // Dashes in the middle of the road on two sides of every block.
      for (let i = -2; i <= 2; i++) {
        list.push({
          x: x + CELL / 2,
          y: 0.03,
          z: z + i * 6,
          w: 0.5,
          h: 0.04,
          d: 2.6,
          color: WHITE,
          flat: true,
        });
        list.push({
          x: x + i * 6,
          y: 0.03,
          z: z + CELL / 2,
          w: 2.6,
          h: 0.04,
          d: 0.5,
          color: WHITE,
          flat: true,
        });
      }
    }
  }
  for (const side of [-1, 1]) {
    add(side * (HALF + 1), 0, 0, 2, 3, HALF * 2 + 4, NEON.pink);
    add(0, 0, side * (HALF + 1), HALF * 2 + 4, 3, 2, NEON.pink);
  }
  for (const { x, z } of TREES) {
    add(x, 0, z, 1.2, 3, 1.2, '#8a4b20');
    add(x, 2.6, z, 4.2, 2.6, 4.2, '#1fa83a', 0.2);
    add(x, 5, z, 2.8, 2.2, 2.8, NEON.green, -0.3);
  }
  for (let i = 0; i < 14; i++) {
    const angle = i * 2.4;
    const far = 50 + ((i * 37) % 90);
    const x = Math.sin(angle) * far;
    const z = Math.cos(angle) * far;
    const y = 30 + ((i * 13) % 16);
    add(x, y, z, 16, 4, 8, 'cloud');
    add(x + 2, y + 3.4, z, 8, 4, 6, 'cloud');
  }
  for (const place of PLACES) {
    if (place.landmark) landmark(place, add);
    else {
      const { x, z, size, height, color } = place;
      add(x, 0, z, size * 2, height, size * 2, NEON[color]);
      add(x, 0, z, size * 2 + 0.3, 0.9, size * 2 + 0.3, BLACK);
      add(x, height, z, size * 2 + 0.8, 0.6, size * 2 + 0.8, WHITE);
      // Doors and windows go straight through, so every side of the building gets them.
      const through = size * 2 + 0.34;
      add(x, 0, z, 2.6, 3, through, BLACK);
      add(x, 0, z, through, 3, 2.6, BLACK);
      if (place.height > 14) {
        for (const at of [-4.6, 4.6]) {
          add(x + at, 2.6, z, 2.4, 2.8, through, WHITE);
          add(x, 2.6, z + at, through, 2.8, 2.4, WHITE);
        }
      }
    }
  }
  return list;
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

/** The site's own pages. Each one looks like what is inside. */
function landmark({ landmark: kind, x, z }: Place, add: AddBrick) {
  if (kind === 'contact') {
    add(x, 0, z, 4, 3, 4, BLACK);
    add(x, 3, z, 10, 6, 10, NEON.yellow);
    add(x, 6.4, z, 6, 0.7, 10.3, BLACK);
    add(x, 6.4, z, 10.3, 0.7, 6, BLACK);
    add(x + 5.6, 6, z, 0.7, 5, 0.7, BLACK);
    add(x + 5.6, 9.6, z + 1.2, 0.7, 1.8, 3, NEON.red);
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
async function smallTexture(file: string) {
  const image = new Image();
  image.src = `/Assets/images/${encodeURIComponent(file)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const scale = Math.max(512 / image.width, 288 / image.height);
  canvas
    .getContext('2d')!
    .drawImage(image, (512 - image.width * scale) / 2, 0, image.width * scale, image.height * scale);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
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

  const road = new Mesh(new PlaneGeometry(900, 900), new MeshLambertMaterial());
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  scene.add(road);

  const list = bricks();
  const solid = list.filter((b) => !b.flat);
  const walls = new InstancedMesh(unit, new MeshLambertMaterial(), list.length);
  const edges = new InstancedMesh(unit, outline, solid.length);
  walls.castShadow = walls.receiveShadow = true;
  const place = new Object3D();
  list.forEach((b, i) => {
    place.position.set(b.x, b.y, b.z);
    place.rotation.y = b.turn ?? 0;
    place.scale.set(b.w, b.h, b.d);
    place.updateMatrix();
    walls.setMatrixAt(i, place.matrix);
  });
  solid.forEach((b, i) => {
    place.position.set(b.x, b.y, b.z);
    place.rotation.y = b.turn ?? 0;
    place.scale.set(b.w + RIM * 2, b.h + RIM * 2, b.d + RIM * 2);
    place.updateMatrix();
    edges.setMatrixAt(i, place.matrix);
  });
  scene.add(walls, edges);

  for (const ramp of CITY.ramps) {
    const side = new Shape();
    side.moveTo(-ramp.d, 0);
    side.lineTo(ramp.d, 0);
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
    hull.scale.setScalar(1.05);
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
    group.position.set(spot.x, spot.height + (spot.landmark ? 3.4 : 1.5), spot.z);
    scene.add(group);
    return group;
  });

  // Every project shows its picture on all four walls. Pictures load once the car gets near.
  const screens = PLACES.filter((p) => p.image).map((spot) => {
    const width = spot.size * 2 + 0.36;
    const height = (width * 9) / 16;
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
    mesh.position.set(spot.x, spot.height - height / 2 - 0.5, spot.z);
    scene.add(mesh);
    return { spot, picture, asked: false };
  });
  function loadScreens(x: number, z: number) {
    for (const screen of screens) {
      if (screen.asked || Math.hypot(screen.spot.x - x, screen.spot.z - z) > 110) continue;
      screen.asked = true;
      smallTexture(screen.spot.image!).then(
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
  const propMeshes = props.map((prop) => {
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

  const car = new Group();
  const shell = new Group().add(
    block(2.5, 0.8, 4.6, NEON.pink, 0, 0.95),
    block(2.1, 0.85, 2.1, BLACK, 0, 1.75, -0.3),
    block(2.2, 0.2, 2.2, NEON.yellow, 0, 2.25, -0.3),
    block(2.7, 0.25, 0.6, NEON.yellow, 0, 2, -2.2),
    block(0.25, 0.7, 0.25, BLACK, 0.9, 1.6, -2.2),
    block(0.25, 0.7, 0.25, BLACK, -0.9, 1.6, -2.2),
  );
  const glow = (color: string, x: number, z: number) => {
    const lamp = new Mesh(unit, new MeshBasicMaterial({ color }));
    lamp.scale.set(0.55, 0.32, 0.12);
    lamp.position.set(x, 1.05, z);
    shell.add(lamp);
  };
  for (const x of [-0.8, 0.8]) {
    glow('#ffffff', x, 2.36);
    glow(NEON.red, x, -2.36);
  }
  const tyre = new CylinderGeometry(0.62, 0.62, 0.55, 10).rotateZ(Math.PI / 2);
  const wheels = [1, -1].flatMap((side) =>
    [1.45, -1.45].map((z) => {
      const roll = new Group().add(new Mesh(tyre, material(BLACK)));
      const cap = new Mesh(unit, material(WHITE));
      cap.scale.set(0.6, 0.5, 0.5);
      roll.add(cap);
      const wheel = new Group().add(roll);
      wheel.position.set(side * 1.3, 0.62, z);
      return { wheel, roll, front: z > 0 };
    }),
  );
  car.add(shell, ...wheels.map((w) => w.wheel));
  scene.add(car);

  const CONFETTI = phone ? 60 : 140;
  const confetti = new InstancedMesh(unit, new MeshBasicMaterial(), CONFETTI);
  confetti.frustumCulled = false;
  confetti.visible = false;
  for (let i = 0; i < CONFETTI; i++) confetti.setColorAt(i, new Color(Object.values(NEON)[i % 7]));
  scene.add(confetti);

  function paint() {
    const css = getComputedStyle(document.documentElement);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const dark = document.documentElement.dataset.theme === 'dark';
    (scene.background as Color).set(dark ? '#1d1233' : token('--paper'));
    fog.color.set(dark ? '#1d1233' : token('--paper'));
    outline.color.set(dark ? '#000000' : token('--line'));
    signFace.color.set(token('--ink'));
    road.material.color.set(dark ? '#33304a' : '#3c3c3c');
    ambient.intensity = dark ? 1.1 : 1.5;
    sun.intensity = dark ? 1.5 : 2.1;
    const themed: Record<string, string> = dark
      ? { surface: '#565078', cloud: '#4a3a78' }
      : { surface: '#e9e6da', cloud: '#ffffff' };
    list.forEach((b, i) => walls.setColorAt(i, new Color(themed[b.color] ?? b.color)));
    walls.instanceColor!.needsUpdate = true;
  }
  paint();

  return {
    renderer,
    scene,
    camera,
    sun,
    car,
    shell,
    wheels,
    propMeshes,
    signs,
    confetti,
    paint,
    loadScreens,
  };
}
