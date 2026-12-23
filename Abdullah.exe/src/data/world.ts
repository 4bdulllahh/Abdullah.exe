import type { Box, Loop, Ramp } from '../lib/car';
import { ALLEY, PITCH } from '../lib/games';

/** Everything around the city: hill, beach, harbour, island, stunt park and farm. No three.js in here. */

export const EDGE = 240; // From the middle to the end of the world.
export const TOWN = 126; // From the middle to the end of the city.
export const TILE = 3; // Size of one square of ground.
export const TILES = (EDGE * 2) / TILE;
export const SEA = -1;

export type Surface = 'road' | 'grass' | 'gravel' | 'sand' | 'water' | 'concrete' | 'pitch';
const SURFACES: Surface[] = ['road', 'grass', 'gravel', 'sand', 'water', 'concrete', 'pitch'];

export interface Brick {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  /** A colour, or 'surface' and 'cloud' for the ones that follow the theme. */
  color: string;
  turn?: number;
  /** Leans forward, for the rails of a slope. */
  tilt?: number;
  flat?: boolean;
}

export const NEON_WORLD = {
  yellow: '#fbff48',
  pink: '#ff70a6',
  blue: '#3b82f6',
  green: '#33ff57',
  purple: '#a855f7',
  orange: '#ff9f1c',
  red: '#ff2a2a',
};
const N = NEON_WORLD;
const BLACK = '#121212';
const WHITE = '#fffdf5';
const WOOD = '#a5672f';

/** The same "random" numbers on every visit. */
export const chance = (seed: number) => {
  const v = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const smooth = (from: number, to: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// ---- Ground ---------------------------------------------------------------------------------
export const HILL = { x: 186, z: 9, radius: 60, top: 22 };
export const TUNNEL = { x: HILL.x, half: 6, roof: 8 };
const ISLAND = { x: 81, z: -207, radius: 17 };
const QUAY = { x: -96, half: 42, end: -171 };
const PIPE = { x: -75, half: 18, flat: 7, top: 7.5, from: 150, to: 231 };

const hill = (x: number, z: number) => {
  const far = Math.hypot(x - HILL.x, z - HILL.z) / HILL.radius;
  return far >= 1 ? 0 : (HILL.top * (1 + Math.cos(far * Math.PI))) / 2;
};

function shape(x: number, z: number) {
  const out = Math.max(Math.abs(x), Math.abs(z)) - TOWN;
  if (out <= 3) return 0;
  if (z > 132 && Math.abs(x) < 105) {
    const across = Math.abs(x - PIPE.x);
    if (z < PIPE.from || z > PIPE.to || across > PIPE.half) return 0;
    return PIPE.top * (Math.max(0, across - PIPE.flat) / (PIPE.half - PIPE.flat)) ** 2;
  }
  if (z < -TOWN) {
    const onQuay = Math.abs(x - QUAY.x) <= QUAY.half;
    const shore = onQuay ? (z < QUAY.end ? -6 : 0) : -6 * smooth(138, 186, -z);
    const island = Math.hypot(x - ISLAND.x, z - ISLAND.z);
    return Math.max(shore, 0.4 - 6.4 * smooth(ISLAND.radius, ISLAND.radius + 9, island));
  }
  // Rolling countryside, flat where a road runs.
  const rolling = (Math.sin(x / 11) * Math.cos(z / 14) + Math.sin(z / 23 + x / 31)) * 1.3 + 0.9;
  const calm = smooth(3, 21, out) * (inRoads(x, z, 9) ? 0 : 1) * smooth(8, 20, fromFlats(x, z));
  return Math.max(0, rolling * calm * (1 - smooth(0, 8, hill(x, z)))) + hill(x, z);
}

/** The football pitch and the bowling lane. */
const FLATS: Rect[] = [
  [PITCH.x - PITCH.w, PITCH.z - PITCH.d, PITCH.x + PITCH.w, PITCH.z + PITCH.d],
  [ALLEY.x - ALLEY.w, ALLEY.from, ALLEY.x + ALLEY.w, ALLEY.to],
];
const fromFlats = (x: number, z: number) =>
  Math.min(
    ...FLATS.map(([x1, z1, x2, z2]) => Math.hypot(Math.max(x1 - x, 0, x - x2), Math.max(z1 - z, 0, z - z2))),
  );

type Rect = [x1: number, z1: number, x2: number, z2: number];
const ROADS: Rect[] = [
  [126, -63, 192, -51],
  [180, -63, 192, 81],
  [126, 69, 192, 81],
  [-6, 126, 6, 141],
  [-150, -6, -126, 6],
  [75, -144, 87, -126],
  [-102, -144, -90, -126],
  [162, 81, 174, 171],
];
const inRoads = (x: number, z: number, more = 0) =>
  ROADS.some(([x1, z1, x2, z2]) => x >= x1 - more && x <= x2 + more && z >= z1 - more && z <= z2 + more);

type Point = [x: number, z: number];
/** Around the farm and back. */
export const RALLY: Point[] = [
  [-150, 0], [-168, 6], [-180, 30], [-168, 57], [-150, 78], [-165, 105], [-195, 111], [-219, 93], [-222, 60],
  [-204, 36], [-216, 9], [-225, -24], [-207, -48], [-219, -78], [-201, -105], [-168, -108], [-147, -87],
  [-165, -57], [-180, -33], [-162, -12], [-150, 0],
]; // prettier-ignore
const arc = (from: number, to: number, near: number, far: number, parts: number) =>
  Array.from({ length: parts + 1 }, (_, i): Point => {
    const angle = from + ((to - from) * i) / parts;
    const out = near + ((far - near) * i) / parts;
    return [HILL.x + Math.sin(angle) * out, HILL.z + Math.cos(angle) * out];
  });
/** Hairpins up the west side, then once around the top. It may only cross the tunnel where that has a roof. */
export const CLIMB: Point[] = [
  [138, -57],
  ...arc(-2.3, -0.75, 55, 53, 10),
  ...arc(-0.85, -2.2, 41, 40, 8),
  ...arc(-2.4, -8.6, 30, 7, 18),
];

function distanceTo(path: Point[], x: number, z: number) {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1]!;
    const [bx, bz] = path[i]!;
    const length = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = length ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
  }
  return best;
}

function surface(x: number, z: number): Surface {
  if (Math.max(Math.abs(x), Math.abs(z)) < TOWN || inRoads(x, z)) return 'road';
  if (z > 141 && Math.abs(x) < 99) return 'concrete';
  if (fromFlats(x, z) === 0) return x > 0 ? 'pitch' : 'concrete';
  if (z < -TOWN) {
    if (Math.abs(x - QUAY.x) < QUAY.half && z > QUAY.end) return 'concrete';
    if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.radius - 5) return 'grass';
    return shape(x, z) < SEA - 0.4 ? 'water' : 'sand';
  }
  if (distanceTo(RALLY, x, z) < 5 || distanceTo(CLIMB, x, z) < 4) return 'gravel';
  return 'grass';
}

/** Heights at the corners of every tile, and what each tile is made of. */
export const HEIGHTS = new Float32Array((TILES + 1) ** 2);
const GROUND = new Uint8Array(TILES ** 2);
for (let row = 0; row <= TILES; row++) {
  for (let col = 0; col <= TILES; col++) {
    const x = col * TILE - EDGE;
    const z = row * TILE - EDGE;
    HEIGHTS[row * (TILES + 1) + col] = shape(x, z);
    if (row < TILES && col < TILES) {
      GROUND[row * TILES + col] = SURFACES.indexOf(surface(x + TILE / 2, z + TILE / 2));
    }
  }
}

/**
 * Round road corners. The ground is made of squares, so each corner gets a small piece on top.
 * `x`, `z` is the sharp corner, `dx`, `dz` point to the middle of the curve, `kind` fills the tip.
 */
export interface Bend {
  x: number;
  z: number;
  dx: number;
  dz: number;
  r: number;
  kind: Surface;
}
const bend = (x: number, z: number, dx: number, dz: number, r: number, kind: Surface): Bend => ({ x, z, dx, dz, r, kind }); // prettier-ignore
const BOTH = [-1, 1];
export const BENDS: Bend[] = [
  ...BOTH.flatMap((a) => BOTH.map((b) => bend(a * TOWN, b * TOWN, -a, -b, 17, 'grass'))),
  // The two turns of the hill road, outside and inside.
  bend(192, -63, -1, 1, 15, 'grass'),
  bend(192, 81, -1, -1, 15, 'grass'),
  bend(180, -51, -1, 1, 6, 'road'),
  bend(180, 69, -1, -1, 6, 'road'),
  // Where a road leaves the city.
  ...[-63, 69].map((z) => bend(TOWN, z, 1, -1, 5, 'road')),
  ...[-51, 81].map((z) => bend(TOWN, z, 1, 1, 5, 'road')),
  ...BOTH.map((a) => bend(a * 6, TOWN, a, 1, 5, 'road')),
  ...BOTH.map((a) => bend(-TOWN, a * 6, -1, a, 5, 'road')),
  ...[81, -96].flatMap((x) => BOTH.map((a) => bend(x + a * 6, -TOWN, a, -1, 5, 'road'))),
  ...BOTH.map((a) => bend(168 + a * 6, 81, a, 1, 5, 'road')),
  ...BOTH.map((a) => bend(a * 99, 141, -a, 1, 10, 'grass')),
];
const bendAt = (x: number, z: number) =>
  BENDS.find((b) => {
    const across = (x - b.x) * b.dx;
    const along = (z - b.z) * b.dz;
    if (across < 0 || along < 0 || across > b.r || along > b.r) return false;
    return Math.hypot(b.r - across, b.r - along) > b.r;
  });
/** The middle line of the big turns. */
export const BEND_DASHES = BENDS.slice(0, 6).flatMap(({ x, z, dx, dz, r }, i) => {
  const out = r - (i < 4 ? 7 : 6);
  return [0.18, 0.5, 0.82].map((part) => {
    const angle = (part * Math.PI) / 2;
    return {
      x: x + dx * (r - Math.cos(angle) * out),
      z: z + dz * (r - Math.sin(angle) * out),
      turn: -dx * dz * angle,
    };
  });
});

const tile = (v: number) => Math.max(0, Math.min(TILES - 1, Math.floor((v + EDGE) / TILE)));
/** What a whole square is made of, without the round corners that lie on top. */
export const tileSurface = (x: number, z: number) => SURFACES[GROUND[tile(z) * TILES + tile(x)]!]!;
export const surfaceAt = (x: number, z: number) => bendAt(x, z)?.kind ?? tileSurface(x, z);

/** The two sides of the road cut into the hill, and whether the hill closes over it. */
export const inCut = (x: number, z: number) =>
  Math.abs(x - TUNNEL.x) <= TUNNEL.half && Math.abs(z - HILL.z) < HILL.radius;
export const covered = (z: number) => hill(TUNNEL.x, z) >= TUNNEL.roof;

/** Height of the bare ground. In the tunnel it depends on whether you are in it or on top of it. */
export function terrainAt(x: number, z: number, y: number) {
  if (inCut(x, z)) {
    const top = hill(x, z);
    return top >= TUNNEL.roof && y >= top - 2.5 ? top : 0;
  }
  const col = tile(x);
  const row = tile(z);
  const right = (x + EDGE) / TILE - col;
  const down = (z + EDGE) / TILE - row;
  const at = (r: number, c: number) => HEIGHTS[r * (TILES + 1) + c]!;
  const a = at(row, col);
  const d = at(row + 1, col + 1);
  // Every tile is two triangles, split from corner to corner, exactly as it is drawn.
  if (right > down) {
    const b = at(row, col + 1);
    return a + (b - a) * right + (d - b) * down;
  }
  const c = at(row + 1, col);
  return a + (c - a) * down + (d - c) * right;
}

// ---- Things that stand on it ------------------------------------------------------------------
export const WORLD_BRICKS: Brick[] = [];
export const WORLD_BOXES: Box[] = [];
export const WORLD_RAMPS: Ramp[] = [];

/** y is the bottom of the block. */
function show(x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0) {
  WORLD_BRICKS.push({ x, y: y + h / 2, z, w, h, d, color, turn });
}
function wall(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
  show(x, y, z, w, h, d, color);
  WORLD_BOXES.push({ x, z, w: w / 2, d: d / 2, top: y + h, base: y });
}

// Dashes in the middle of the roads that lead out of the city.
for (const [x1, z1, x2, z2] of ROADS) {
  const across = x2 - x1 > z2 - z1;
  const length = across ? x2 - x1 : z2 - z1;
  for (let at = 3; at < length; at += 6) {
    // The turns of the hill road have their own dashes.
    if (across ? x1 + at > 177 : x1 === 180 && (at < 15 || at > length - 15)) continue;
    WORLD_BRICKS.push({
      x: across ? x1 + at : (x1 + x2) / 2,
      y: 0.03,
      z: across ? (z1 + z2) / 2 : z1 + at,
      w: across ? 2.6 : 0.5,
      h: 0.04,
      d: across ? 0.5 : 2.6,
      color: WHITE,
      flat: true,
    });
  }
}

for (const side of [-1, 1]) {
  wall(side * (EDGE + 1), -6, 0, 2, 10, EDGE * 2 + 4, N.pink);
  wall(0, -6, side * (EDGE + 1), EDGE * 2 + 4, 10, 2, N.pink);
}

/** Shows up at night. Its beam takes the car up. */
export const UFO = { x: -196, z: 84, y: 15, reach: 4.5 };

/** Tunnels painted on the wall at both ends of the world. They work anyway. */
export const PORTAL = { z: -90, half: 4.5 };
// Tunnels painted on the walls at both ends, with a road that leads nowhere.
for (const side of [-1, 1]) {
  const x = side * (EDGE - 0.1);
  show(x, -1, PORTAL.z, 0.5, 8.6, 12, N.orange);
  show(x - side * 0.2, -1, PORTAL.z, 0.5, 7.4, 9, BLACK);
  for (let i = 0; i < 3; i++)
    show(x - side * 0.35, 0.6 + i * 1.6, PORTAL.z, 0.5, 1 - i * 0.25, 0.7 - i * 0.18, WHITE);
}
/** High over a crossing. The UFO puts cars down here. */
export const SKY_DECK = { x: -51, z: -51, top: 46 };
wall(SKY_DECK.x, SKY_DECK.top - 2, SKY_DECK.z, 24, 2, 24, 'cloud');
show(SKY_DECK.x, SKY_DECK.top - 4, SKY_DECK.z, 16, 2, 16, 'cloud');

// Tunnel: walls that hold the hill back, a roof with lights, and a painted gate at both ends.
let wasCovered = false;
for (let z = HILL.z - HILL.radius + 1.5; z < HILL.z + HILL.radius; z += TILE) {
  const closed = covered(z);
  for (const side of [-1, 1]) {
    const x = TUNNEL.x + side * (TUNNEL.half + 1);
    // Higher than the hill at every corner of the wall, or grass would poke through.
    const top = Math.max(0.8, ...[-1, 1].flatMap((a) => [-1.6, 1.6].map((b) => hill(x + a, z + b) + 0.35)));
    wall(x, 0, z, 2, closed ? TUNNEL.roof - 0.4 : top, TILE, '#77738a');
  }
  if (closed) show(TUNNEL.x, TUNNEL.roof - 1.4, z, TUNNEL.half * 2, 0.8, TILE, '#4b475c');
  if (closed && Math.round(z / TILE) % 2) show(TUNNEL.x, TUNNEL.roof - 1.7, z, 5, 0.35, 0.8, N.yellow);
  if (closed !== wasCovered) {
    const edge = z - 1.5;
    show(TUNNEL.x, TUNNEL.roof - 2.2, edge, TUNNEL.half * 2 + 6, 3, 1.4, N.orange);
    for (const side of [-1, 1]) {
      show(TUNNEL.x + side * (TUNNEL.half + 1.6), 0, edge, 2.8, TUNNEL.roof - 1, 1.4, N.orange);
      show(TUNNEL.x + side * 3.4, TUNNEL.roof - 1.7, edge, 2.4, 2, 1.7, BLACK);
    }
  }
  wasCovered = closed;
}
show(HILL.x, HILL.top, HILL.z + 6, 0.5, 11, 0.5, BLACK);

// Bridge from the beach to the island.
const BRIDGE = { x: 81, top: 6.4 };
WORLD_RAMPS.push(
  { x: BRIDGE.x, z: -142.5, w: 5, d: 14.5, top: BRIDGE.top, dir: 2 },
  { x: BRIDGE.x, z: -201.5, w: 5, d: 14.5, top: BRIDGE.top, dir: 0 },
);
wall(BRIDGE.x, BRIDGE.top - 1, -172, 10, 1, 30, '#8d8aa0');
for (const side of [-1, 1]) {
  wall(BRIDGE.x + side * 5.4, BRIDGE.top - 1, -172, 0.8, 2.2, 30, N.red);
  for (const z of [-160, -184]) {
    wall(BRIDGE.x + side * 6.6, -6, z, 1.8, 24, 1.8, N.red);
    show(BRIDGE.x, 15.4, z, 13.4, 1.4, 1.4, N.red);
  }
  // Rails on the way up, or the blunt end of the bridge rail would catch the car.
  for (const [middle, way] of [
    [-142.5, -1],
    [-201.5, 1],
  ] as const) {
    const [x, slope, parts] = [BRIDGE.x + side * 5.4, Math.atan(BRIDGE.top / 29), 12];
    const y = BRIDGE.top / 2 + 1.2 - 1.1 / Math.cos(slope);
    WORLD_BRICKS.push({
      x,
      y,
      z: middle,
      w: 0.8,
      h: 2.2,
      d: 29 / Math.cos(slope),
      color: N.red,
      tilt: -way * slope,
    });
    for (let i = 0; i < parts; i++) {
      const z = middle + way * ((i + 0.5) / parts - 0.5) * 29;
      const top = ((i + 1) / parts) * BRIDGE.top + 1.2;
      // The tip is thin, so the car always slides off to one side of it.
      WORLD_BOXES.push({ x, z, w: i ? 0.4 : 0.05, d: 14.5 / parts, top });
    }
  }
  // Cables, drawn as steps.
  for (let i = 0; i < 9; i++) {
    const dip = Math.abs(i - 4) / 4;
    show(BRIDGE.x + side * 6.6, BRIDGE.top + 1, -172 + (i - 4) * 2.7, 0.3, 2 + dip * dip * 8, 0.3, BLACK);
  }
}
export const LIGHTHOUSE = { x: ISLAND.x + 8, y: 22, z: ISLAND.z - 5 };
for (let i = 0; i < 5; i++) {
  const w = 6 - i * 0.6;
  if (i) show(ISLAND.x + 8, i * 4, ISLAND.z - 5, w, 4, w, i % 2 ? WHITE : N.red);
  else wall(ISLAND.x + 8, 0, ISLAND.z - 5, w, 4, w, N.red);
}
show(ISLAND.x + 8, 20, ISLAND.z - 5, 5, 0.7, 5, BLACK);
show(ISLAND.x + 8, 20.7, ISLAND.z - 5, 2.6, 2.6, 2.6, N.yellow);
show(ISLAND.x + 8, 23.3, ISLAND.z - 5, 4, 1.4, 4, N.red);

function palm(x: number, z: number, seed: number) {
  const y = terrainAt(x, z, 0);
  const tall = 5 + chance(seed) * 3;
  WORLD_BOXES.push({ x, z, w: 0.5, d: 0.5, top: y + tall, base: y - 1 });
  for (let i = 0; i < 4; i++)
    show(x + i * 0.22, y + (i * tall) / 4, z, 0.9, tall / 4, 0.9, i % 2 ? '#b98243' : WOOD);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + seed;
    const reach = 1.9;
    show(
      x + 0.8 + Math.sin(angle) * reach,
      y + tall - 0.1,
      z + Math.cos(angle) * reach,
      1.3,
      0.4,
      3.8,
      i % 2 ? N.green : '#1fa83a',
      angle,
    );
  }
}
for (let i = 0; i < 16; i++) {
  const x = -36 + i * 17 + chance(i) * 8;
  if (Math.abs(x - BRIDGE.x) > 10 && x < 232) palm(x, -134 - chance(i + 40) * 8, i);
}
palm(ISLAND.x - 9, ISLAND.z + 2, 71);
palm(ISLAND.x - 4, ISLAND.z - 9, 72);

// Beach: towels, a hut and rocks.
for (let i = 0; i < 12; i++) {
  const x = -34 + i * 21 + chance(i + 7) * 9;
  const z = -141 - chance(i + 90) * 5;
  if (Math.abs(x - BRIDGE.x) < 10) continue;
  WORLD_BRICKS.push({
    x,
    y: terrainAt(x, z, 0) + 0.12,
    z,
    w: 1.6,
    h: 0.14,
    d: 3,
    color: Object.values(N)[i % 7]!,
    turn: chance(i) * 2,
  });
}
wall(24, 0, -133, 9, 4, 5, N.orange);
show(24, 4, -133, 11, 0.8, 7, WHITE);
show(24, 1.6, -135.6, 6.4, 1.6, 0.4, BLACK);
show(24, 5, -133, 5, 2, 0.6, N.pink);

// Harbour: containers, a crane and a ship.
const boxes: [number, number, number, number][] = [
  [-128, -150, 0, 0], [-128, -150, 1, 3], [-128, -156, 0, 5], [-112, -132, 0, 1], [-66, -150, 0, 2],
  [-66, -150, 1, 6], [-66, -156, 0, 4], [-66, -156, 1, 0], [-66, -156, 2, 3], [-80, -133, 0, 5],
]; // prettier-ignore
for (const [x, z, level, color] of boxes) {
  const paint = Object.values(N)[color]!;
  wall(x, level * 4.4, z, 13, 4.4, 5, paint);
  for (let i = -2; i <= 2; i++) show(x + i * 2.4, level * 4.4 + 0.5, z, 0.4, 3.4, 5.3, BLACK);
}
for (const x of [-104, -88]) {
  for (const z of [-168, -156]) wall(x, 0, z, 1.4, 20, 1.4, N.yellow);
  show(x, 9, -162, 1, 1, 12, N.yellow);
}
show(-96, 20, -168, 18, 1.6, 1.6, N.yellow);
show(-96, 20, -156, 18, 1.6, 1.6, N.yellow);
show(-96, 21.6, -176, 3, 1.8, 58, N.yellow);
show(-96, 23.4, -160, 5, 4, 5, WHITE);
show(-96, 24.8, -162.6, 3.6, 1.6, 0.4, BLACK);
wall(-96, -4, -192, 58, 8, 15, N.blue);
show(-96, -4, -192, 58.5, 3.4, 15.5, N.red);
wall(-119, 4, -192, 9, 8, 12, WHITE);
show(-119, 9, -192, 9.6, 1.6, 9, BLACK);
show(-119, 12, -192, 3.4, 5, 3.4, N.orange);
for (let i = 0; i < 6; i++)
  show(-104 + i * 6.8, 4, -192, 6, 4 + (i % 3) * 3.4, 11, Object.values(N)[(i * 3) % 7]!);
for (let x = -134; x <= -58; x += 9.5) wall(x, 0, -169.6, 1, 1.1, 1, BLACK);

// Stunt park: over the buses, a loop, a half-pipe and small kickers.
WORLD_RAMPS.push(
  { x: 0, z: 162, w: 6, d: 10, top: 6.5, dir: 0 },
  { x: 0, z: 217, w: 7, d: 10, top: 5.5, dir: 2 },
  { x: 24, z: 159, w: 3.5, d: 4, top: 2.6, dir: 0 },
  { x: 24, z: 195, w: 3.5, d: 5, top: 3.6, dir: 0 },
  { x: 81, z: 171, w: 4, d: 6, top: 4.4, dir: 0 },
  { x: 81, z: 213, w: 4, d: 6, top: 4.4, dir: 2 },
  { x: -36, z: 171, w: 3.5, d: 5, top: 3.4, dir: 0 },
  { x: -36, z: 207, w: 3.5, d: 5, top: 3.4, dir: 2 },
);
for (let i = 0; i < 6; i++) {
  const z = 177.5 + i * 4.8;
  const color = [N.red, N.yellow, N.blue, N.pink, N.purple, N.green][i]!;
  wall(0, 0.5, z, 12, 3.4, 3.6, color);
  show(0, 2.2, z, 12.2, 1.1, 3.8, BLACK);
  for (const x of [-4, 4]) show(x, 0, z, 1.8, 1.4, 3.9, BLACK);
}
/** Drives up the inside and comes out one lane further. Works from both sides, each with its own lane. */
export const LOOPS: Loop[] = [{ x: 48, z: 189, radius: 9, shift: 7 }];
for (const { x, z, radius, shift } of LOOPS) {
  // Arrows on the ground show the lane.
  for (const way of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        WORLD_BRICKS.push({
          x: (way < 0 ? x : x - shift) + side * 0.75,
          y: 0.04,
          z: z + way * (13 + i * 3.4),
          w: 0.6,
          h: 0.06,
          d: 2.4,
          color: N.yellow,
          turn: side * way * 0.75,
          flat: true,
        });
      }
    }
  }
  const parts = 28;
  for (let i = 0; i < parts; i++) {
    // Drawn by the scene as tilted plates. These are only the posts that hold it up.
    if (i !== 7 && i !== 21) continue;
    const out = i === 7 ? 1 : -1;
    for (const side of [-1, 1])
      wall(x - shift / 2 + side * 7.5, 0, z + out * (radius + 1.5), 1, radius + 1, 1, BLACK);
  }
}
for (const x of [-10, 10]) wall(x, 0, 142, 1.6, 9, 1.6, BLACK);
show(0, 8, 142, 22, 3, 1.8, N.yellow);

/** The way onto the football pitch. Open (under the ground) until a match starts. */
export const GATE = { x: 168, z: PITCH.z - PITCH.d - 0.5, w: 6, d: 0.5, top: -1 };
export const moveGate = (closed: boolean) => {
  GATE.top = closed ? 4 : -1;
};
WORLD_BOXES.push(GATE);
// Football pitch. The ball has to stay in, so the walls are higher than its middle.
{
  const { x, z, w, d, goal } = PITCH;
  for (const side of [-1, 1]) {
    // From the post of the entrance to the corner.
    const [post, corner] = [GATE.x + side * 7, x + side * (w + 1)];
    wall((post + corner) / 2, 0, GATE.z, Math.abs(corner - post), 4, 1, WHITE);
    wall(post, 0, GATE.z, 2, 9, 2, N.pink);
  }
  show(GATE.x, 9, GATE.z, 18, 2.4, 2.4, N.yellow);
  wall(x, 0, z + d + 0.5, w * 2 + 2, 4, 1, WHITE);
  for (const end of [-1, 1]) {
    const paint = end > 0 ? N.pink : N.blue;
    for (const side of [-1, 1]) {
      const long = d - goal - 1;
      wall(x + end * (w + 0.5), 0, z + side * (goal + 1 + long / 2), 1, 4, long, WHITE);
      wall(x + end * (w + 3), 0, z + side * (goal + 0.5), 6, 5, 1, paint);
    }
    wall(x + end * (w + 6), 0, z, 1, 5, goal * 2 + 2, paint);
    show(x + end * (w + 0.5), 5, z, 1.4, 1, goal * 2 + 2.4, paint);
    WORLD_BRICKS.push({ x: x + end * (w - 8), y: 0.05, z, w: 0.5, h: 0.06, d: 26, color: WHITE, flat: true });
  }
  WORLD_BRICKS.push({ x, y: 0.05, z, w: 0.5, h: 0.06, d: d * 2, color: WHITE, flat: true });
}
// Bowling lane.
for (const side of [-1, 1]) {
  wall(
    ALLEY.x + side * (ALLEY.w + 0.5),
    0,
    (ALLEY.ball - 4 + ALLEY.to) / 2,
    1,
    3,
    ALLEY.to - ALLEY.ball + 4,
    N.blue,
  );
}
wall(ALLEY.x, 0, ALLEY.to + 0.5, ALLEY.w * 2 + 2, 7, 1, N.purple);
for (let i = 0; i < 10; i++) {
  WORLD_BRICKS.push({
    x: ALLEY.x - 6.75 + i * 1.5,
    y: 0.06,
    z: ALLEY.line,
    w: 1.5,
    h: 0.06,
    d: 1.2,
    color: i % 2 ? BLACK : N.yellow,
    flat: true,
  });
}

// Farm: a barn you can drive through, a windmill and hills full of trees.
for (const side of [-1, 1]) wall(-192 + side * 6.5, 0, -6, 1, 7, 16, N.red);
wall(-192, 7, -6, 15, 1.2, 17.5, WHITE);
show(-192, 8.2, -6, 10, 1.6, 17, '#c21a1a');
show(-192, 9.8, -6, 5, 1.4, 16.5, '#c21a1a');
export const WINDMILL = { x: -150, z: 45, y: 13 };
for (let i = 0; i < 4; i++) {
  const w = 6 - i;
  if (i) show(WINDMILL.x, i * 3.5, WINDMILL.z, w, 3.5, w, i % 2 ? N.orange : WHITE);
  else wall(WINDMILL.x, 0, WINDMILL.z, w, 3.5, w, WHITE);
}

function tree(x: number, z: number, seed: number) {
  const y = terrainAt(x, z, 99);
  const big = 0.8 + chance(seed) * 0.7;
  WORLD_BOXES.push({ x, z, w: 0.7, d: 0.7, top: y + 6 * big, base: y - 1 });
  show(x, y - 0.5, z, 1.2 * big, 3.2 * big, 1.2 * big, '#8a4b20');
  show(x, y + 2.5 * big, z, 4.2 * big, 2.6 * big, 4.2 * big, '#1fa83a', chance(seed + 1) * 1.5);
  show(x, y + 4.9 * big, z, 2.8 * big, 2.4 * big, 2.8 * big, N.green, chance(seed + 2) * 1.5);
}
for (let i = 0, placed = 0; i < 900 && placed < 120; i++) {
  const x = (chance(i * 3 + 1) * 2 - 1) * (EDGE - 5);
  const z = -118 + chance(i * 3 + 2) * (EDGE + 112);
  const clear = [0, 4, -4].every((dx) => [0, 4, -4].every((dz) => surfaceAt(x + dx, z + dz) === 'grass'));
  const taken = WORLD_BOXES.some((b) => Math.abs(b.x - x) < b.w + 5 && Math.abs(b.z - z) < b.d + 5);
  const secret = Math.hypot(x - UFO.x, z - UFO.z) < 12 || (Math.abs(z - PORTAL.z) < 10 && Math.abs(x) > 205);
  // Nothing may stand in the run-up to the stunt park.
  const runUp = z > TOWN && z < 145 && Math.abs(x) < 100;
  if (!clear || taken || secret || runUp || inCut(x, z) || Math.abs(x - TUNNEL.x) < 11) continue;
  if (placed++ % 6) tree(x, z, i);
  else {
    const y = terrainAt(x, z, 99);
    const size = 2 + chance(i) * 3;
    wall(x, y - 1, z, size, size * 0.8 + 1, size * 0.9, '#8b879b');
  }
}

/** Their names pop up when you drive in. The first match wins. */
export const AREAS: { name: string; at: Rect }[] = [
  { name: 'STUNT PARK', at: [-99, 141, 99, 240] },
  { name: 'LIGHTHOUSE ISLAND', at: [58, -235, 104, -188] },
  { name: 'THE HARBOUR', at: [-138, -175, -54, -128] },
  { name: 'THE BEACH', at: [-54, -240, 240, -128] },
  { name: 'FOOTBALL PITCH', at: [138, 141, 202, 214] },
  { name: 'THE HILL', at: [128, -128, 240, 141] },
  { name: 'THE FARM', at: [-240, -128, -128, 141] },
];
export const areaAt = (x: number, z: number) =>
  AREAS.find(({ at: [x1, z1, x2, z2] }) => x > x1 && x < x2 && z > z1 && z < z2)?.name;
