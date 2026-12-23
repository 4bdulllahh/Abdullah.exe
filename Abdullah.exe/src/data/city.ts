import type { Box, City, Prop, Ramp } from '../lib/car';
import { PROJECTS, type Color, type Project } from './projects.ts';

export const CELL = 34; // One block and the road beside it.
export const SLAB = 20; // The pavement of one block.
const RINGS = 3;
export const HALF = (RINGS + 0.5) * CELL + 7;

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
      const tall = lot.featured ? 17 : 9 + ((i * 7) % 5);
      places.push({
        ...at,
        size: lot.featured ? 7 : 6,
        height: tall,
        ...(lot.image && { image: lot.image }),
      });
    }
  });
  return { places, parks };
}

export const { places: PLACES, parks: PARKS } = planCity(PROJECTS);

export type PropKind = 'crate' | 'pin' | 'ball' | 'letter';
export interface CityProp extends Prop {
  kind: PropKind;
  char?: string;
  color: Color;
}

const COLORS: Color[] = ['yellow', 'pink', 'green', 'blue', 'orange', 'purple', 'red'];
const SHAPES: Record<PropKind, { radius: number; mass: number; bounce: number }> = {
  crate: { radius: 0.9, mass: 0.12, bounce: 0.35 },
  pin: { radius: 0.8, mass: 0.08, bounce: 0.3 },
  ball: { radius: 1.5, mass: 0.06, bounce: 0.75 },
  letter: { radius: 1.5, mass: 0.15, bounce: 0.3 },
};

export function makeProps(): CityProp[] {
  const props: CityProp[] = [];
  const add = (kind: PropKind, x: number, z: number, char?: string) => {
    const { radius, mass, bounce } = SHAPES[kind];
    const color = COLORS[props.length % COLORS.length]!;
    props.push({
      kind,
      x,
      y: radius,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      radius,
      mass,
      bounce,
      asleep: true,
      color,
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

export const CITY: City = {
  half: HALF,
  ramps: RAMPS,
  boxes: [
    ...PLACES.map(({ x, z, size, height }): Box => ({ x, z, w: size, d: size, top: height })),
    ...TREES.map(({ x, z }): Box => ({ x, z, w: 0.7, d: 0.7, top: 6 })),
  ],
};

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
