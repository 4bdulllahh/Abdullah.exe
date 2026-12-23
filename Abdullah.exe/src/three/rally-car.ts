import {
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  BoxGeometry,
  Shape,
  TorusGeometry,
  type Material,
} from 'three';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import type { Font } from 'three/addons/loaders/FontLoader.js';
import { makeKit } from './kit';

const PINK = '#ff2f7d';
const WHITE = '#fffdf5';
const BLACK = '#161616';
const YELLOW = '#fbff48';
const BLUE = '#2f6bff';
const GOLD = '#ffb300';
const WHEEL_RADIUS = 0.64;
/** Room around a wheel, so it can turn and bounce without touching the body. */
const OPENING = 0.86;
/** The car tumbles around this height in a flip. */
const MIDDLE = 1;

/** A slice of the car seen from the side, as [length, height] points, made as wide as needed. */
function profile(points: [number, number][], width: number, wheel?: number) {
  const shape = new Shape();
  points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  // From the last corner back to the first one, over the wheel.
  if (wheel !== undefined) shape.absarc(wheel, WHEEL_RADIUS - 0.04, OPENING, 0, Math.PI, false);
  shape.closePath();
  // Drawn in x and y, then turned so its length runs along z.
  return new ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).rotateY(-Math.PI / 2);
}

/** Where the middle of a profile ends up, since the kit centres every shape. */
function middle(points: [number, number][]): [number, number, number] {
  const z = points.map((p) => p[0]);
  const y = points.map((p) => p[1]);
  return [0, (Math.min(...y) + Math.max(...y)) / 2, (Math.min(...z) + Math.max(...z)) / 2];
}

/** A cartoon 80s rally car. It looks along +z. */
export function makeRallyCar(outline: Material, font: Font) {
  const kit = makeKit();
  const slab = (points: [number, number][], width: number, color: string, x = 0, edge = true) => {
    const [, y, z] = middle(points);
    kit.add(profile(points, width), color, [x, y, z], undefined, edge);
  };

  // Body, with a stripe band all around and a dark belly.
  slab([[-2.35, 0.75], [-2.35, 1.5], [-1.3, 1.5], [0.8, 1.38], [2.25, 1.12], [2.42, 0.95], [2.42, 0.75]], 2.36, WHITE); // prettier-ignore
  kit.box(2.4, 0.34, 4.86, PINK, [0, 0.72, 0.03]);
  kit.box(2.2, 0.26, 4.5, BLACK, [0, 0.45, 0]);
  // Slanted side stripes, the loud kind.
  for (const side of [-1.2, 1.2]) {
    slab([[-0.5, 0.92], [-0.34, 0.92], [-0.16, 1.4], [-0.32, 1.4]], 0.05, BLUE, side, false); // prettier-ignore
    slab([[-0.3, 0.92], [-0.2, 0.92], [-0.02, 1.4], [-0.12, 1.4]], 0.05, YELLOW, side, false); // prettier-ignore
  }
  kit.box(0.5, 0.04, 1.6, BLUE, [-0.45, 1.29, 1.48], [0.18, 0, 0], false);
  kit.box(0.24, 0.04, 1.6, PINK, [0, 1.29, 1.48], [0.18, 0, 0], false);

  // Cabin: dark glass between a white roof and pillars.
  const glass: [number, number][] = [[-1.75, 1.45], [-1.15, 2.2], [0.15, 2.25], [0.95, 1.35]]; // prettier-ignore
  slab(glass, 1.92, '#20242e');
  for (const x of [-0.95, 0.95]) {
    slab([[-0.62, 1.45], [-0.62, 2.2], [-0.42, 2.2], [-0.42, 1.45]], 0.12, WHITE, x, false); // prettier-ignore
    slab([[0.72, 1.4], [0, 2.2], [0.16, 2.22], [0.95, 1.38]], 0.12, WHITE, x, false); // prettier-ignore
    slab([[-1.75, 1.45], [-1.2, 2.2], [-0.95, 2.2], [-1.45, 1.45]], 0.12, WHITE, x, false); // prettier-ignore
  }
  kit.box(1.98, 0.14, 1.5, WHITE, [0, 2.26, -0.5]);
  kit.box(0.7, 0.24, 0.7, PINK, [0, 2.42, -0.2]);
  kit.box(0.5, 0.12, 0.06, BLACK, [0, 2.43, 0.16], undefined, false);
  for (let i = 0; i < 3; i++)
    kit.box(1.7, 0.07, 0.3, BLACK, [0, 1.72 + i * 0.2, -1.75 + i * 0.17], [-0.3, 0, 0], false);

  // Wide boxy arches.
  for (const side of [-1, 1]) {
    for (const z of [1.45, -1.45]) {
      const wide = z < 0 ? 0.46 : 0.4;
      const low = WHEEL_RADIUS - 0.04;
      const arch: [number, number][] = [[z - 1.06, low], [z - 0.8, 1.62], [z + 0.72, 1.62], [z + 1, low]]; // prettier-ignore
      // A black wall behind the wheel, then the arch with a round opening.
      slab(arch, 0.12, BLACK, side * 1.15, false);
      kit.add(profile(arch, wide, z), WHITE, [side * (1.21 + wide / 2), (low + 1.62) / 2, z - 0.03]);
      kit.box(wide + 0.14, 0.1, 1.44, PINK, [side * (1.15 + wide / 2), 1.65, z - 0.04], undefined, false);
    }
    kit.box(0.3, 0.3, 1.2, BLACK, [side * 1.24, 0.52, 0]);
    kit.box(0.3, 0.2, 0.2, WHITE, [side * 1.2, 1.52, 0.62]);
    kit.box(0.05, 0.62, 0.72, WHITE, [side * 1.22, 1.12, 0.28], undefined, false);
  }
  const number = new TextGeometry('86', { font, size: 0.42, depth: 0.04, curveSegments: 3 });
  kit.add(number, BLACK, [1.26, 1.12, 0.28], [0, Math.PI / 2, 0], false);
  kit.add(number, BLACK, [-1.26, 1.12, 0.28], [0, -Math.PI / 2, 0], false);

  // Front: bumper, grille and the bar for the four big lamps.
  kit.box(2.5, 0.42, 0.34, WHITE, [0, 0.66, 2.46]);
  kit.box(1.5, 0.2, 0.06, BLACK, [0, 0.68, 2.65], undefined, false);
  kit.box(2.1, 0.12, 0.12, BLACK, [0, 0.98, 2.5]);
  const lamp = new CylinderGeometry(0.25, 0.25, 0.2, 10).rotateX(Math.PI / 2);
  for (const x of [-0.84, -0.28, 0.28, 0.84]) kit.add(lamp, BLACK, [x, 1.18, 2.52]);

  // Back: big wing, exhausts and a dark panel for the lights.
  kit.box(2.1, 0.36, 0.06, BLACK, [0, 1.2, -2.37], undefined, false);
  for (const x of [-0.75, 0.75]) kit.box(0.14, 0.75, 0.5, BLACK, [x, 1.86, -2.05], [0.25, 0, 0]);
  kit.box(2.7, 0.14, 0.85, YELLOW, [0, 2.3, -2.25], [-0.14, 0, 0]);
  for (const x of [-1.36, 1.36]) kit.box(0.1, 0.5, 0.95, PINK, [x, 2.24, -2.25]);
  const pipe = new CylinderGeometry(0.13, 0.13, 0.35, 8).rotateX(Math.PI / 2);
  for (const x of [0.5, 0.85]) kit.add(pipe, '#9a9a9a', [x, 0.52, -2.45]);

  const shell = kit.build(outline);
  const light = (color: string, w: number, h: number, x: number, y: number, z: number) => {
    const mesh = new Mesh(new BoxGeometry(w, h, 0.06), new MeshBasicMaterial({ color }));
    mesh.position.set(x, y, z);
    shell.add(mesh);
    return mesh.material;
  };
  const glow = new CylinderGeometry(0.2, 0.2, 0.05, 10).rotateX(Math.PI / 2);
  const lamps = new MeshBasicMaterial({ color: '#fff7c2' });
  for (const x of [-0.84, -0.28, 0.28, 0.84]) {
    const mesh = new Mesh(glow, lamps);
    mesh.position.set(x, 1.18, 2.63);
    shell.add(mesh);
  }
  const brakes = [-0.78, 0.78].map((x) => light('#8a0f16', 0.5, 0.24, x, 1.22, -2.41));
  for (const x of [-0.38, 0.38]) light('#ff9f1c', 0.18, 0.24, x, 1.22, -2.41);

  const flapKit = makeKit(0.04);
  for (const x of [-1.38, 1.38]) flapKit.box(0.5, 0.5, 0.06, '#ff2a2a', [x, -0.25, 0]);
  const flaps = flapKit.build(outline);
  flaps.position.set(0, 0.62, -2.3);
  const mast = makeKit(0.02);
  mast.box(0.05, 1.3, 0.05, BLACK, [0, 0.65, 0], undefined, false);
  mast.box(0.02, 0.24, 0.36, YELLOW, [0, 1.18, -0.2]);
  const antenna = mast.build(outline);
  antenna.position.set(-0.7, 2.3, -1);
  shell.add(flaps, antenna);

  const wheelKit = makeKit(0.05);
  const side = [0, 0, Math.PI / 2] as [number, number, number];
  wheelKit.add(new CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.56, 14), BLACK, [0, 0, 0], side);
  wheelKit.add(new CylinderGeometry(0.44, 0.44, 0.6, 12), GOLD, [0, 0, 0], side, false);
  wheelKit.add(new CylinderGeometry(0.33, 0.33, 0.61, 12), BLACK, [0, 0, 0], side, false);
  for (let i = 0; i < 3; i++)
    wheelKit.box(0.63, 0.13, 0.84, GOLD, [0, 0, 0], [(i * Math.PI) / 3, 0, 0], false);
  wheelKit.box(0.66, 0.2, 0.2, WHITE, [0, 0, 0], undefined, false);
  const model = wheelKit.build(outline);
  const wheels = [1, -1].flatMap((x) =>
    [1.45, -1.45].map((z) => {
      const roll = model.clone();
      const wheel = new Group().add(roll);
      wheel.position.set(x * 1.24, WHEEL_RADIUS, z);
      return { wheel, roll, front: z > 0 };
    }),
  );

  // What the driver sees. It takes the place of the body in the driver view.
  const seat = makeKit(0.03);
  seat.box(2.2, 1, 0.7, BLACK, [0, 1.07, 0.8]);
  // Floor and doors, or the wheels would show.
  seat.box(2.4, 0.1, 3, BLACK, [0, 0.8, -0.6]);
  for (const x of [-1.2, 1.2]) seat.box(0.1, 0.7, 3, PINK, [x, 1.12, -0.6]);
  seat.box(0.5, 0.1, 0.3, PINK, [-0.45, 1.6, 0.75]);
  seat.box(2.2, 0.2, 1.6, WHITE, [0, 1.2, 1.7], [0.14, 0, 0]);
  seat.box(0.5, 0.04, 1.6, BLUE, [-0.45, 1.32, 1.7], [0.14, 0, 0], false);
  seat.box(0.24, 0.04, 1.6, PINK, [0, 1.32, 1.7], [0.14, 0, 0], false);
  for (const x of [-1, 1]) {
    seat.box(0.07, 1.3, 0.07, WHITE, [x * 1.08, 1.85, 0.5], [-0.8, 0, 0]);
    seat.box(0.4, 0.1, 1.44, PINK, [x * 1.4, 1.62, 1.45]);
  }
  seat.box(2.3, 0.08, 1, WHITE, [0, 2.5, -0.35]);
  seat.box(0.55, 0.16, 0.06, BLACK, [-0.1, 2.36, 0.25]);
  const cabin = seat.build(outline);
  const rim = makeKit(0.02);
  rim.add(new TorusGeometry(0.3, 0.035, 6, 16), BLACK, [0, 0, 0]);
  rim.box(0.56, 0.05, 0.05, GOLD, [0, 0, 0], undefined, false);
  rim.box(0.05, 0.3, 0.05, GOLD, [0, -0.15, 0], undefined, false);
  rim.box(0.12, 0.12, 0.08, PINK, [0, 0, -0.02], undefined, false);
  const steering = rim.build(outline);
  const column = new Group().add(steering);
  column.position.set(0.36, 1.56, 0.3);
  column.rotation.x = 0.35;
  cabin.add(column);
  cabin.visible = false;

  const inner = new Group().add(shell, cabin, ...wheels.map((w) => w.wheel));
  inner.position.y = -MIDDLE;
  const tumble = new Group().add(inner);
  tumble.position.y = MIDDLE;
  const car = new Group().add(tumble);
  return { car, tumble, shell, cabin, steering, wheels, flaps, antenna, brakes, wheelRadius: WHEEL_RADIUS };
}
