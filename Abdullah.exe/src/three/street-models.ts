import {
  ConeGeometry,
  CylinderGeometry,
  InstancedMesh,
  Color,
  Mesh,
  Object3D,
  type Material,
  type Scene,
} from 'three';
import type { CityProp, StreetKind } from '../data/city';
import { NEON_WORLD as N } from '../data/world';
import { makeKit } from './kit';

const BLACK = '#121212';
const WHITE = '#fffdf5';
const WOOD = '#a5672f';
type Kit = ReturnType<typeof makeKit>;

/** Every model stands on y = 0. White parts of a tinted kind take the colour of the thing. */
const MODELS: Record<StreetKind, (kit: Kit) => void> = {
  lamp({ box }) {
    box(0.7, 0.5, 0.7, BLACK, [0, 0.25, 0]);
    box(0.28, 6.4, 0.28, '#3f3b52', [0, 3.4, 0]);
    box(0.28, 0.28, 2.2, '#3f3b52', [0, 6.5, 0.95]);
    box(0.7, 0.35, 1.1, N.yellow, [0, 6.25, 1.8]);
  },
  sign({ box }) {
    box(0.2, 2.6, 0.2, BLACK, [0, 1.3, 0]);
    box(1.7, 1.7, 0.16, N.yellow, [0, 2.9, 0], [0, 0, Math.PI / 4]);
    box(0.24, 0.8, 0.24, BLACK, [0, 3.1, 0], undefined, false);
    box(0.24, 0.24, 0.24, BLACK, [0, 2.4, 0], undefined, false);
  },
  fence({ box }) {
    for (const x of [-1.1, 1.1]) box(0.24, 1.5, 0.24, WHITE, [x, 0.75, 0]);
    for (const y of [0.55, 1.15]) box(2.7, 0.26, 0.14, WHITE, [0, y, 0]);
  },
  umbrella({ add, box }) {
    box(0.16, 3.2, 0.16, BLACK, [0, 1.6, 0]);
    add(new ConeGeometry(2.1, 1.1, 8), WHITE, [0, 3.3, 0]);
  },
  bench({ box }) {
    for (const x of [-0.9, 0.9]) box(0.2, 0.6, 0.7, BLACK, [x, 0.3, 0]);
    box(2.4, 0.16, 0.8, WOOD, [0, 0.68, 0]);
    box(2.4, 0.6, 0.14, WOOD, [0, 1.2, -0.36]);
  },
  hydrant({ add, box }) {
    add(new CylinderGeometry(0.34, 0.4, 1, 8), N.red, [0, 0.5, 0]);
    add(new CylinderGeometry(0.2, 0.36, 0.3, 8), N.red, [0, 1.12, 0]);
    box(1, 0.3, 0.3, WHITE, [0, 0.7, 0]);
  },
  cone({ add, box }) {
    box(0.9, 0.12, 0.9, BLACK, [0, 0.06, 0]);
    add(new CylinderGeometry(0.22, 0.34, 0.5, 8), N.orange, [0, 0.37, 0]);
    add(new CylinderGeometry(0.15, 0.22, 0.28, 8), WHITE, [0, 0.74, 0]);
    add(new CylinderGeometry(0.06, 0.15, 0.3, 8), N.orange, [0, 1.02, 0]);
  },
  bin({ box }) {
    box(0.95, 1.2, 0.95, '#1fa83a', [0, 0.6, 0]);
    box(1.1, 0.2, 1.1, BLACK, [0, 1.28, 0]);
  },
  barrel({ add }) {
    add(new CylinderGeometry(0.66, 0.66, 1.7, 10), WHITE, [0, 0.85, 0]);
    for (const y of [0.45, 1.25])
      add(new CylinderGeometry(0.71, 0.71, 0.14, 10), BLACK, [0, y, 0], undefined, false);
  },
  hay({ box }) {
    box(2.4, 1.7, 1.7, '#f2c230', [0, 0.85, 0]);
    for (const x of [-0.6, 0.6]) box(0.14, 1.76, 1.76, WOOD, [x, 0.85, 0], undefined, false);
  },
  castle({ box, add }) {
    box(1.5, 0.7, 1.5, '#e8b75c', [0, 0.35, 0]);
    for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) box(0.4, 0.5, 0.4, '#f0c774', [x, 0.95, z]);
    add(new ConeGeometry(0.4, 0.7, 4), N.pink, [0, 1.05, 0]);
  },
};
const TINTED: StreetKind[] = ['umbrella', 'barrel'];

/** Draws each kind in two calls, however many there are. Returns one handle per thing, and a way to show its moves. */
export function makeStreet(
  scene: Scene,
  props: CityProp[],
  outline: Material,
  colorOf: (p: CityProp) => string,
) {
  const handles = new Map<CityProp, Object3D>();
  const spots = new Map<CityProp, { meshes: InstancedMesh[]; index: number }>();
  for (const kind of Object.keys(MODELS) as StreetKind[]) {
    const mine = props.filter((p) => p.kind === kind);
    if (!mine.length) continue;
    const kit = makeKit(0.08);
    MODELS[kind](kit);
    const meshes = kit.build(outline).children.map((part) => {
      const { geometry, material } = part as Mesh;
      // The physics hold on to the middle of a thing, the model starts at its feet.
      geometry.translate(0, -mine[0]!.radius, 0);
      const mesh = new InstancedMesh(geometry, material, mine.length);
      mesh.frustumCulled = false;
      return mesh;
    });
    meshes[0]!.castShadow = true;
    if (TINTED.includes(kind)) mine.forEach((p, i) => meshes[0]!.setColorAt(i, new Color(colorOf(p))));
    scene.add(...meshes);
    mine.forEach((prop, index) => {
      handles.set(prop, new Object3D());
      spots.set(prop, { meshes, index });
    });
  }
  return {
    handles,
    sync(prop: CityProp) {
      const spot = spots.get(prop);
      if (!spot) return;
      const handle = handles.get(prop)!;
      handle.updateMatrix();
      for (const mesh of spot.meshes) {
        mesh.setMatrixAt(spot.index, handle.matrix);
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
