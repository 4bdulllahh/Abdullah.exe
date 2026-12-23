import {
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  type Material,
  type Object3D as Thing,
  type Scene,
} from 'three';
import type { Traffic } from '../lib/traffic';
import type { Walker } from '../lib/crowd';
import { NEON_WORLD as N } from '../data/world';
import { makeKit } from './kit';

const BLACK = '#121212';
const WHITE = '#fffdf5';
const GLASS = '#22304a';
type Kit = ReturnType<typeof makeKit>;

function wheels({ box }: Kit, front: number, back: number) {
  for (const x of [-1, 1]) for (const z of [front, back]) box(0.4, 0.9, 0.9, BLACK, [x, 0.45, z]);
}
function lights({ box }: Kit, front: number, back: number, y = 0.85) {
  for (const x of [-0.7, 0.7]) {
    box(0.4, 0.3, 0.1, '#fff7b0', [x, y, front], undefined, false);
    box(0.4, 0.25, 0.1, N.red, [x, y, back], undefined, false);
  }
}
/** Small car, taxi, van and pickup. They all look along +z and stand on y = 0. */
const CARS: ((kit: Kit, color: string) => void)[] = [
  (kit, color) => {
    kit.box(2.1, 0.8, 4, color, [0, 0.85, 0]);
    kit.box(1.8, 0.8, 2.1, GLASS, [0, 1.6, -0.3]);
    kit.box(1.9, 0.2, 2.2, color, [0, 2.05, -0.3]);
    wheels(kit, 1.2, -1.2);
    lights(kit, 2.02, -2.02);
  },
  (kit) => {
    kit.box(2.1, 0.8, 4.5, N.yellow, [0, 0.85, 0]);
    kit.box(1.8, 0.75, 2.2, GLASS, [0, 1.6, -0.2]);
    kit.box(1.9, 0.18, 2.3, N.yellow, [0, 2.03, -0.2]);
    kit.box(1, 0.4, 0.4, WHITE, [0, 2.3, -0.2]);
    for (let i = 0; i < 8; i++) {
      kit.box(2.14, 0.2, 0.28, BLACK, [0, i % 2 ? 0.95 : 0.75, -1.9 + i * 0.54], undefined, false);
    }
    wheels(kit, 1.35, -1.35);
    lights(kit, 2.27, -2.27);
  },
  (kit, color) => {
    kit.box(2.2, 2.1, 3.3, color, [0, 1.6, -0.6]);
    kit.box(2.2, 1.1, 1.3, color, [0, 1.1, 1.6]);
    kit.box(1.9, 0.7, 0.9, GLASS, [0, 1.95, 1.3]);
    kit.box(2.24, 0.4, 2.4, WHITE, [0, 1.8, -0.7], undefined, false);
    wheels(kit, 1.35, -1.35);
    lights(kit, 2.27, -2.27);
  },
  (kit, color) => {
    kit.box(2.2, 0.7, 4.6, color, [0, 0.95, 0]);
    kit.box(2, 0.9, 1.6, GLASS, [0, 1.7, 0.4]);
    kit.box(2.1, 0.2, 1.7, color, [0, 2.2, 0.4]);
    for (const x of [-1, 1]) kit.box(0.2, 0.5, 1.9, color, [x, 1.5, -1.35]);
    kit.box(1.4, 0.7, 1.2, '#a5672f', [0, 1.6, -1.3]);
    wheels(kit, 1.45, -1.45);
    lights(kit, 2.32, -2.32, 1);
  },
];

/** One ordinary car: 0 is small, 1 a taxi, 2 a van and 3 a pickup. */
export function carModel(outline: Material, kind: number, color: string) {
  const kit = makeKit(0.08);
  CARS[kind]!(kit, color);
  return kit.build(outline);
}

const SKIN = ['#8d5a36', '#f0c39a', '#c98a5b', '#5d3a22'];
const SHIRTS = [N.pink, N.blue, N.yellow, N.purple, N.orange, WHITE];
function person({ box }: Kit, n: number) {
  const skin = SKIN[n % 4]!;
  box(0.6, 0.75, 0.42, n % 2 ? '#2c3e70' : BLACK, [0, 0.38, 0]);
  box(0.8, 0.85, 0.5, SHIRTS[n]!, [0, 1.15, 0]);
  for (const x of [-0.52, 0.52]) box(0.22, 0.75, 0.26, skin, [x, 1.15, 0]);
  box(0.56, 0.56, 0.56, skin, [0, 1.86, 0]);
  if (n % 3 === 0) {
    box(0.64, 0.2, 0.64, SHIRTS[(n + 2) % 6]!, [0, 2.2, 0]);
    box(0.6, 0.08, 0.4, SHIRTS[(n + 2) % 6]!, [0, 2.14, 0.4], undefined, false);
  } else box(0.64, 0.24, 0.64, n % 2 ? '#3b2314' : BLACK, [0, 2.18, -0.03]);
  for (const x of [-0.13, 0.13]) box(0.09, 0.12, 0.05, BLACK, [x, 1.88, 0.29], undefined, false);
}
function cat({ box }: Kit, n: number) {
  const fur = [N.orange, BLACK, WHITE][n]!;
  box(0.4, 0.42, 0.9, fur, [0, 0.42, 0]);
  box(0.46, 0.42, 0.42, fur, [0, 0.78, 0.55]);
  for (const x of [-0.15, 0.15]) {
    box(0.12, 0.16, 0.1, fur, [x, 1.05, 0.5], undefined, false);
    box(0.08, 0.1, 0.04, N.green, [x * 0.7, 0.82, 0.78], undefined, false);
  }
  box(0.12, 0.7, 0.12, fur, [0, 0.9, -0.5]);
}
function pigeon({ box }: Kit) {
  box(0.34, 0.34, 0.6, '#8f93a8', [0, 0.3, 0]);
  box(0.24, 0.28, 0.24, '#5a5e78', [0, 0.6, 0.28]);
  box(0.1, 0.08, 0.16, N.orange, [0, 0.58, 0.46], undefined, false);
  box(1.1, 0.07, 0.32, '#a9adc2', [0, 0.42, -0.02], undefined, false);
}

/** Draws many copies of one model in two calls. */
export function copies(scene: Scene, model: Group, count: number) {
  const meshes = model.children.map((part) => {
    const { geometry, material } = part as Mesh;
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    return mesh;
  });
  meshes[0]!.castShadow = true;
  scene.add(...meshes);
  return (index: number, pose: Thing) => {
    pose.updateMatrix();
    for (const mesh of meshes) {
      mesh.setMatrixAt(index, pose.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

interface Bird {
  x: number;
  y: number;
  z: number;
  /** From 0 to 1 on its way to the next spot. 0 is on the ground. */
  flight: number;
  from: { x: number; z: number };
  to: { x: number; z: number };
  shift: number;
}

export function makeLife(
  scene: Scene,
  outline: Material,
  traffic: Traffic[],
  crowd: Walker[],
  birdSpots: { x: number; z: number }[],
  birdCount: number,
) {
  const colors = [N.blue, N.green, N.pink, N.purple, N.orange, N.red];
  const cars = traffic.map((_, i) => {
    const model = carModel(outline, i % CARS.length, colors[(i * 5) % colors.length]!);
    scene.add(model);
    return model;
  });

  const looks = crowd.map((w, i) => (w.cat ? 6 + (i % 3) : i % 6));
  const spots = looks.map((look, i) => looks.slice(0, i).filter((l) => l === look).length);
  const draw = Array.from({ length: 9 }, (_, look) => {
    const count = looks.filter((l) => l === look).length;
    if (!count) return;
    const kit = makeKit(0.06);
    if (look < 6) person(kit, look);
    else cat(kit, look - 6);
    return copies(scene, kit.build(outline), count);
  });

  const birdKit = makeKit(0.05);
  pigeon(birdKit);
  const drawBird = copies(scene, birdKit.build(outline), birdCount);
  const birds: Bird[] = Array.from({ length: birdCount }, (_, i) => {
    const spot = birdSpots[Math.floor(i / 6) % birdSpots.length]!;
    return { x: spot.x, y: 0, z: spot.z, flight: 0, from: spot, to: spot, shift: i };
  });

  const pose = new Object3D();
  return {
    /** Everything within reach of the noise flies off. */
    scareBirds(x: number, z: number, reach: number) {
      let flew = false;
      for (const bird of birds) {
        if (bird.flight || Math.hypot(bird.x - x, bird.z - z) > reach) continue;
        const next = birdSpots[(birdSpots.indexOf(bird.to) + 1) % birdSpots.length]!;
        Object.assign(bird, { flight: 0.0001 + (bird.shift % 6) * 0.004, from: bird.to, to: next });
        flew = true;
      }
      return flew;
    },
    update(dt: number, time: number) {
      traffic.forEach((car, i) => {
        const model = cars[i]!;
        const bob = car.asleep ? Math.sin(time * 9 + i) * 0.02 : 0;
        model.position.set(car.x, car.y - car.radius + bob, car.z);
        model.rotation.set(0, car.heading, car.asleep ? 0 : Math.sin(time * 12) * 0.12);
      });
      crowd.forEach((w, i) => {
        const step = time * w.pace * (w.cat ? 9 : 6);
        pose.position.set(w.x, 0.12 + w.y + (w.walking ? Math.abs(Math.sin(step)) * 0.12 : 0), w.z);
        // A waddle, and arms-out panic in the air.
        pose.rotation.set(w.air > 0 ? -0.5 : 0, w.heading, w.walking ? Math.sin(step) * 0.09 : 0);
        pose.scale.setScalar(1);
        draw[looks[i]!]!(spots[i]!, pose);
      });
      birds.forEach((bird, i) => {
        const seat = bird.shift * 2.4;
        const around = 0.8 + (bird.shift % 3) * 0.7;
        if (bird.flight) bird.flight = Math.min(1, bird.flight + dt / 5);
        const t = bird.flight;
        const ease = t * t * (3 - 2 * t);
        const wide = around + Math.sin(t * Math.PI) * 5;
        const angle = seat + t * 9;
        const oldX = bird.x;
        const oldZ = bird.z;
        bird.x = bird.from.x + (bird.to.x - bird.from.x) * ease + Math.sin(angle) * wide;
        bird.z = bird.from.z + (bird.to.z - bird.from.z) * ease + Math.cos(angle) * wide;
        bird.y = Math.sin(t * Math.PI) ** 0.7 * 15;
        const peck = t ? 0 : Math.max(0, Math.sin(time * 3 + bird.shift * 1.9)) ** 6 * 0.6;
        const heading = t
          ? Math.atan2(bird.x - oldX, bird.z - oldZ)
          : seat + Math.floor(time / 3 + bird.shift);
        pose.position.set(bird.x, 0.14 + bird.y, bird.z);
        pose.rotation.set(peck, heading, t ? Math.sin(time * 26 + bird.shift) * 0.5 : 0);
        pose.scale.setScalar(1.15);
        drawBird(i, pose);
        if (t >= 1) Object.assign(bird, { flight: 0, from: bird.to, shift: bird.shift + 9 });
      });
    },
  };
}
