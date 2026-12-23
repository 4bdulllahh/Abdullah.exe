import type { Box, City, Feel, Prop, Ramp } from '../lib/car';
import {
  EDGE,
  LOOPS,
  WORLD_BOXES,
  WORLD_RAMPS,
  chance,
  surfaceAt,
  terrainAt,
  type Surface,
} from './world.ts';
import { floorsOf, shapeOf } from '../lib/building.ts';
import { PROJECTS, type Color, type Kind, type Project } from './projects.ts';

export const CELL = 34; // One block and the road beside it.
export const SLAB = 20; // The pavement of one block.
const RINGS = 3;
export const HALF = (RINGS + 0.5) * CELL + 7;

/** Height of the ceiling in a showroom. */
export const HALL = 6.6;

export interface Place {
  id: string;
  name: string;
  tagline: string;
  color: Color;
  x: number;
  z: number;
  /** Half width and height of the solid part. */
  size: number;
  height: number;
  image?: string;
  /** What the building looks like. Pages of the site have their own shapes. */
  shape?: Kind;
  /** Cars can drive through the ground floor. */
  hall?: boolean;
  links: { label: string; url: string }[];
  landmark?: 'home' | 'about' | 'skills' | 'logs' | 'work' | 'contact' | 'cv';
}

export type ParkKind = 'pins' | 'jump' | 'crates' | 'trees' | 'balls';
export interface Park {
  kind: ParkKind;
  x: number;
  z: number;
}

const page = (landmark: Place['landmark'], name: string, tagline: string, color: Color, url: string) => ({
  landmark,
  name,
  tagline,
  color,
  links: [{ label: landmark === 'cv' ? 'OPEN MY CV' : 'GO INSIDE', url }],
});

const LANDMARKS = [
  page('contact', 'Contact', 'Send me a message', 'yellow', '/index.html#contact'),
  page('about', 'About', 'Who built all this', 'pink', '/about.html'),
  page('skills', 'Skills', 'The tools I use', 'green', '/skills.html'),
  page('logs', 'Logs', 'Work and university', 'blue', '/logs.html'),
  page('work', 'Works', 'Every project in one list', 'orange', '/work.html'),
  page('cv', 'CV', 'One page, all facts', 'red', '/Assets/Resume/Abdullah_Kamran_CV.pdf'),
  page('home', 'Home', 'Back to the normal site', 'purple', '/index.html'),
];

/** Where the picture hangs on the walls: width, height and the height of its middle. */
export function screenOf({ size, height, shape }: Pick<Place, 'size' | 'height' | 'shape'>) {
  const width = size * 2 + 0.36;
  const tall = width * (shape === 'mobile' ? 1.35 : 9 / 16);
  // An arcade needs room for its lit sign, a phone for its edge.
  const drop = shape === 'games' ? 3 : shape === 'mobile' ? 1 : 0.5;
  return { width, tall, y: height - drop - tall / 2 };
}

/** The more went into a project, the bigger its building. */
function measure(project: Project) {
  const { featured } = project;
  const floors = floorsOf(project);
  const shape = shapeOf(project);
  const size = featured ? 7 : shape === 'mobile' ? 4.6 : 5 + floors * 0.25;
  const top = screenOf({ size, height: 0, shape });
  // Never so low that the picture would hang over the door.
  const least = top.tall / 2 - top.y + (featured ? HALL + 2 : shape === 'mobile' ? 2.4 : 4.6);
  return { shape, size, height: Math.max(least, (featured ? 12 : 7.5) + floors * 1.7) };
}

/** The cells of one square ring around the plaza, walking round it. */
function ring(r: number) {
  const cells: [number, number][] = [];
  for (let i = -r; i < r; i++) cells.push([i, r], [r, -i], [-i, -r], [-r, i]);
  return cells;
}

/** Puts the best work next to the plaza, then everything else, with parks in between. */
export function planCity(projects: Project[]) {
  const best = projects.filter((p) => p.featured);
  const rest = projects.filter((p) => !p.featured);
  const lots = [
    ...best.slice(0, 3),
    LANDMARKS[0]!,
    ...best.slice(3),
    LANDMARKS[1]!,
    ...LANDMARKS.slice(2, 5),
  ];
  lots.push(...rest.slice(0, 9), ...LANDMARKS.slice(5), ...rest.slice(9));

  const cells = [1, 2, 3].flatMap(ring);
  const parkCount = cells.length - lots.length;
  if (parkCount < 5) throw new Error('The city is full. Add a ring in src/data/city.ts.');
  const kinds: ParkKind[] = ['jump', 'pins', 'balls', 'crates', 'trees'];
  // Parks are spread evenly through the outer blocks.
  const outer = cells.length - 8;
  const parkAt = new Set(
    Array.from({ length: parkCount }, (_, i) => 8 + Math.floor(((i + 0.5) * outer) / parkCount)),
  );

  const places: Place[] = [];
  const parks: Park[] = [];
  cells.forEach(([cx, cz], i) => {
    const x = cx * CELL;
    const z = cz * CELL;
    if (parkAt.has(i)) {
      parks.push({ kind: kinds[parks.length % kinds.length]!, x, z });
      return;
    }
    const lot = lots.shift()!;
    const { name, tagline, color, links } = lot;
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const at = { id, name, tagline, color, links, x, z };
    if ('landmark' in lot) places.push({ ...at, landmark: lot.landmark, size: 5, height: 9 });
    else {
      places.push({
        ...at,
        ...measure(lot),
        ...(lot.featured && { hall: true }),
        ...(lot.image && { image: lot.image }),
      });
    }
  });
  return { places, parks };
}

export const { places: PLACES, parks: PARKS } = planCity(PROJECTS);

/** Things along the street that can be knocked over. */
export type StreetKind =
  'lamp' | 'sign' | 'fence' | 'umbrella' | 'bench' | 'hydrant' | 'cone' | 'bin' | 'barrel' | 'hay' | 'castle';
export type PropKind = 'crate' | 'pin' | 'ball' | 'letter' | StreetKind;
export interface CityProp extends Prop {
  kind: PropKind;
  char?: string;
  color: Color;
  /** Which way it faces, in radians. */
  turn: number;
}

const COLORS: Color[] = ['yellow', 'pink', 'green', 'blue', 'orange', 'purple', 'red'];
const SHAPES: Record<PropKind, { radius: number; mass: number; bounce: number }> = {
  crate: { radius: 0.9, mass: 0.12, bounce: 0.35 },
  pin: { radius: 0.8, mass: 0.08, bounce: 0.3 },
  ball: { radius: 1.5, mass: 0.06, bounce: 0.75 },
  letter: { radius: 1.5, mass: 0.15, bounce: 0.3 },
  lamp: { radius: 0.5, mass: 0.12, bounce: 0.1 },
  sign: { radius: 0.5, mass: 0.05, bounce: 0.1 },
  fence: { radius: 1.2, mass: 0.05, bounce: 0.1 },
  umbrella: { radius: 0.7, mass: 0.03, bounce: 0.2 },
  bench: { radius: 0.9, mass: 0.1, bounce: 0.2 },
  hydrant: { radius: 0.6, mass: 0.12, bounce: 0.4 },
  cone: { radius: 0.5, mass: 0.02, bounce: 0.4 },
  bin: { radius: 0.7, mass: 0.05, bounce: 0.3 },
  barrel: { radius: 0.8, mass: 0.1, bounce: 0.35 },
  hay: { radius: 1.3, mass: 0.14, bounce: 0.3 },
  castle: { radius: 0.8, mass: 0.02, bounce: 0.1 },
};

export function makeProps(): CityProp[] {
  const props: CityProp[] = [];
  const add = (kind: PropKind, x: number, z: number, char?: string, turn = 0) => {
    const { radius, mass, bounce } = SHAPES[kind];
    const color = COLORS[props.length % COLORS.length]!;
    props.push({
      kind,
      x,
      y: terrainAt(x, z, 99) + radius,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      radius,
      mass,
      bounce,
      asleep: true,
      color,
      turn,
      ...(char && { char }),
    });
  };
  // Seen from behind the car, which starts looking along +z, right is -x.
  [...'HIRE ME'].forEach((char, i) => char !== ' ' && add('letter', (3 - i) * 3.1, 5, char));
  for (const { kind, x, z } of PARKS) {
    if (kind === 'pins') {
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i <= row; i++) add('pin', x + (i - row / 2) * 2.3, z + row * 2);
      }
    }
    if (kind === 'crates') {
      for (let i = 0; i < 9; i++) add('crate', x + ((i % 3) - 1) * 2.6, z + (Math.floor(i / 3) - 1) * 2.6);
    }
    if (kind === 'balls') for (let i = 0; i < 3; i++) add('ball', x + (i - 1) * 5, z + (i % 2) * 4 - 2);
  }
  // Pavements: two lamps on every block, and a mix of other things.
  const small: StreetKind[] = ['hydrant', 'bench', 'bin', 'sign', 'cone', 'bench'];
  for (let cx = -3; cx <= 3; cx++) {
    for (let cz = -3; cz <= 3; cz++) {
      const x = cx * CELL;
      const z = cz * CELL;
      const seed = (cx + 3) * 7 + cz + 3;
      add('lamp', x + 9, z + 9, undefined, Math.PI / 4);
      add('lamp', x - 9, z - 9, undefined, (Math.PI * 5) / 4);
      if (!cx && !cz) continue;
      const slide = chance(seed) * 8 - 4;
      add(small[seed % 6]!, x + 9, z + slide, undefined, Math.PI / 2);
      add(small[(seed * 5 + 2) % 6]!, x - slide, z - 9, undefined, Math.PI);
    }
  }
  const row = (kind: StreetKind, count: number, x: number, z: number, dx: number, dz: number, turn = 0) => {
    for (let i = 0; i < count; i++) add(kind, x + dx * i, z + dz * i, undefined, turn);
  };
  // Beach.
  for (let i = 0; i < 11; i++) {
    const x = -30 + i * 23 + chance(i) * 6;
    if (Math.abs(x - 81) < 12) continue;
    add(i % 3 === 2 ? 'castle' : 'umbrella', x, -139 - chance(i + 5) * 6);
  }
  add('ball', 40, -141);
  add('ball', 120, -143);
  // Harbour.
  row('barrel', 5, -120, -160, 2.1, 0);
  row('barrel', 4, -119, -162, 2.1, 0);
  for (let i = 0; i < 6; i++) add('crate', -78 + (i % 3) * 2.4, -142 - Math.floor(i / 3) * 2.4);
  // Hill: road works by the tunnel, and a fence at the top.
  row('cone', 6, 181.5, -56, 0, 3);
  row('fence', 5, 180.5, 14, 2.8, 0);
  // Farm.
  for (let i = 0; i < 9; i++) add('hay', -186 + (i % 3) * 3.4, -26 - Math.floor(i / 3) * 3.4);
  row('hay', 3, -204, 74, 3.4, 0);
  row('fence', 9, -178, -9, 0, 2.7, Math.PI / 2);
  row('fence', 7, -160, 90, 2.7, 0);
  row('sign', 3, -188, 24, 0, 6, Math.PI / 2);
  // Stunt park.
  for (const side of [-1, 1]) row('cone', 5, side * 7.6, 148, 0, 4.4);
  row('barrel', 4, 60, 168, 2.2, 0);
  for (let i = 0; i < 10; i++) add('crate', 77.4 + (i % 4) * 2.4, 189 + Math.floor(i / 4) * 2.4);
  return props;
}

export const TREES = PARKS.filter((p) => p.kind === 'trees').flatMap(({ x, z }) =>
  [
    [-6, -6],
    [6, -5],
    [-5, 6],
    [6, 6],
    [0, 0],
  ].map(([dx, dz]) => ({ x: x + dx!, z: z + dz! })),
);

const RAMPS: Ramp[] = PARKS.filter((p) => p.kind === 'jump').flatMap(({ x, z }) => [
  { x, z: z - 5, w: 3.5, d: 4, top: 3.4, dir: 0 },
]);

const FEEL: Record<Surface, Feel> = {
  road: { grip: 1, pace: 1 },
  concrete: { grip: 1, pace: 1 },
  gravel: { grip: 0.5, pace: 0.95 },
  grass: { grip: 0.65, pace: 0.82 },
  sand: { grip: 0.6, pace: 0.7 },
  water: { grip: 0.5, pace: 0.4 },
  pitch: { grip: 0.95, pace: 1 },
};

/** Rain makes every road a little slippery. */
export const weather = { grip: 1 };

export const CITY: City = {
  half: EDGE,
  ramps: [...RAMPS, ...WORLD_RAMPS],
  loops: LOOPS,
  terrain: terrainAt,
  feel: (x, z) => {
    const { grip, pace } = FEEL[surfaceAt(x, z)];
    return { grip: grip * weather.grip, pace };
  },
  boxes: [
    ...PLACES.flatMap(({ x, z, size, height, hall }): Box[] => {
      if (!hall) return [{ x, z, w: size, d: size, top: height }];
      // Open at the front and the back.
      const side = (way: number) => ({ x: x + way * (size - 0.5), z, w: 0.5, d: size, top: height });
      return [side(-1), side(1), { x, z, w: size, d: size, top: height, base: HALL }];
    }),
    ...TREES.map(({ x, z }): Box => ({ x, z, w: 0.7, d: 0.7, top: 6 })),
    ...WORLD_BOXES,
  ],
};

/** The showroom a car is in. */
export const hallAt = (x: number, z: number) =>
  PLACES.find((p) => p.hall && Math.abs(x - p.x) < p.size && Math.abs(z - p.z) < p.size);

export const START = { x: 0, z: -7.5, heading: 0 };
const REACH = 7;

/** The place whose walls are closest to a point, if it is close enough to read. */
export function placeNear(x: number, z: number) {
  let best: Place | undefined;
  let bestGap = REACH;
  for (const place of PLACES) {
    const gap = Math.hypot(
      Math.max(0, Math.abs(x - place.x) - place.size),
      Math.max(0, Math.abs(z - place.z) - place.size),
    );
    if (gap < bestGap) [best, bestGap] = [place, gap];
  }
  return best;
}
