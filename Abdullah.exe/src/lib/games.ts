import { makeCar, stepCar, type Car, type City, type Input, type Prop } from './car';

/** The rules of the minigames. Nothing in here draws anything. */

export type GameId = 'delivery' | 'stunt' | 'bowling' | 'football' | 'smash';
export type Medal = 'gold' | 'silver' | 'bronze';

export interface Game {
  id: GameId;
  name: string;
  how: string;
  color: string;
  /** Seconds on the clock. Bowling has none. */
  seconds: number;
  unit: string;
  /** What bronze, silver and gold cost. */
  medals: [number, number, number];
  start: { x: number; z: number; heading: number };
  /** Where its sign stands in the city, when that is not at the start. */
  sign?: { x: number; z: number };
}

export const PITCH = { x: 169.5, z: 190.5, w: 28.5, d: 19.5, goal: 10 };
export const ALLEY = { x: -169.5, w: 7.5, from: 147, to: 231, ball: 172, line: 186, pins: 212 };

export const GAMES: Game[] = [
  { id: 'delivery', name: 'Pigeon Post', how: 'Follow the arrow and drop letters at my projects. Every drop adds time.', color: '#33ff57', seconds: 35, unit: 'letters', medals: [3, 6, 10], start: { x: 34, z: -17, heading: Math.PI / 2 } },
  { id: 'stunt', name: 'Stunt Show', how: 'Drift, jump, flip and loop. Different tricks in a row multiply. A crash loses them.', color: '#ff9f1c', seconds: 60, unit: 'points', medals: [4000, 10000, 20000], start: { x: 0, z: 130, heading: 0 } },
  { id: 'bowling', name: 'Car Bowling', how: 'Ram the ball into the pins before the striped line. Three balls, thirty pins.', color: '#3b82f6', seconds: 0, unit: 'pins', medals: [12, 20, 27], start: { x: ALLEY.x, z: 152, heading: 0 } },
  { id: 'football', name: 'Car Football', how: 'Push the ball into the goal with the pink posts. Two cars try to stop you.', color: '#ff70a6', seconds: 90, unit: 'goals', medals: [1, 3, 6], start: { x: PITCH.x - 20, z: PITCH.z, heading: Math.PI / 2 }, sign: { x: 122, z: 150 } },
  { id: 'smash', name: 'Smash Time', how: 'Knock over as many things as you can. Lamps, bins, benches, everything counts.', color: '#ff2a2a', seconds: 45, unit: 'things', medals: [20, 35, 55], start: { x: -17, z: -30, heading: 0 } },
]; // prettier-ignore

export function medalFor(game: Game, score: number): Medal | undefined {
  const [bronze, silver, gold] = game.medals;
  return score >= gold ? 'gold' : score >= silver ? 'silver' : score >= bronze ? 'bronze' : undefined;
}

/** Best scores from storage. Anything odd in there is ignored. */
export function readBest(saved: string | null): Partial<Record<GameId, number>> {
  let data: unknown;
  try {
    data = JSON.parse(saved ?? '{}');
  } catch {
    return {};
  }
  if (typeof data !== 'object' || !data) return {};
  const scores = data as Record<string, unknown>;
  const best: Partial<Record<GameId, number>> = {};
  for (const { id } of GAMES) {
    const score = scores[id];
    if (typeof score === 'number' && Number.isFinite(score) && score > 0) best[id] = score;
  }
  return best;
}

// ---- Tricks -----------------------------------------------------------------------------------
export interface Combo {
  points: number;
  /** Different tricks so far. Each one multiplies everything once more. */
  tricks: string[];
  /** Seconds since the last trick. */
  idle: number;
}
export const makeCombo = (): Combo => ({ points: 0, tricks: [], idle: 0 });
export const comboTotal = (combo: Combo) => Math.round(combo.points * combo.tricks.length);

const HOLD = 1.6; // Seconds to begin the next trick.
export interface Moves {
  drifting: boolean;
  speed: number;
  /** Seconds in the air. */
  air: number;
  /** Something that just happened, like a flip. */
  trick?: string | undefined;
  crashed: boolean;
}

/** Returns the points when a combo is finished, and 0 when a crash ends it. */
export function stepCombo(combo: Combo, moves: Moves, dt: number): number | undefined {
  const add = (name: string, points: number) => {
    combo.points += points;
    combo.idle = 0;
    if (!combo.tricks.includes(name)) combo.tricks.push(name);
  };
  if (moves.crashed && combo.tricks.length) {
    Object.assign(combo, makeCombo());
    return 0;
  }
  combo.idle += dt;
  if (moves.drifting) add('DRIFT', moves.speed * 7 * dt);
  if (moves.air > 0.7) add('AIR', 260 * dt);
  if (moves.trick) add(moves.trick, moves.trick === 'LOOP' ? 1000 : 500);
  if (combo.tricks.length && combo.idle > HOLD) {
    const total = comboTotal(combo);
    Object.assign(combo, makeCombo());
    return total;
  }
  return undefined;
}

// ---- Deliveries -------------------------------------------------------------------------------
interface Spot {
  id: string;
  x: number;
  z: number;
}

/** The next address: never the same twice in a row, and further away the better you do. */
export function nextStop<T extends Spot>(
  places: T[],
  from: { x: number; z: number },
  done: number,
  dice: number,
): T {
  const far = (p: Spot) => Math.abs(p.x - from.x) + Math.abs(p.z - from.z);
  const most = 80 + done * 14;
  const fits = places.filter((p) => far(p) > 45 && far(p) < Math.max(100, most));
  const list = fits.length ? fits : [...places].sort((a, b) => far(b) - far(a)).slice(0, 5);
  return list[Math.floor(dice * list.length)]!;
}
/** Extra seconds for a trip. They get tighter with every letter. */
export const tripTime = (from: { x: number; z: number }, to: Spot, done: number) =>
  4 + (Math.abs(to.x - from.x) + Math.abs(to.z - from.z)) / (11 + Math.min(done, 10) * 0.8);

// ---- Bowling ----------------------------------------------------------------------------------
const thing = (x: number, z: number, radius: number, mass: number, bounce: number): Prop => ({
  x, y: radius, z, vx: 0, vy: 0, vz: 0, radius, mass, bounce, asleep: true,
}); // prettier-ignore

export const makeBall = (x: number, z: number) => thing(x, z, 2.2, 0.12, 0.6);
/** Heavy, and it hardly slows down. */
export const makeBowlingBall = () => thing(ALLEY.x, ALLEY.ball, 1.6, 0.5, 1.5);
export function makePins() {
  const pins: Prop[] = [];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) {
      pins.push(thing(ALLEY.x + (i - row / 2) * 2.6, ALLEY.pins + row * 2.3, 0.8, 0.05, 0.3));
    }
  }
  return pins;
}
/** Pins that are not where they stood. */
export function countFallen(pins: Prop[]) {
  const fresh = makePins();
  return pins.filter((p, i) => Math.hypot(p.x - fresh[i]!.x, p.z - fresh[i]!.z) > 0.5).length;
}

// ---- Football ---------------------------------------------------------------------------------
export interface Rival {
  car: Car;
  keeper: boolean;
  /** Seconds it has been standing against something, and seconds it still backs up. */
  stuck: number;
  back: number;
}
/** Slower than the player, or they would win every match. */
const RIVAL_SPEED = 12;
export const makeRivals = (): Rival[] =>
  [false, true].map((keeper) => ({
    car: makeCar(PITCH.x + (keeper ? 24 : 18), PITCH.z + (keeper ? 0 : 9), -Math.PI / 2),
    keeper,
    stuck: 0,
    back: 0,
  }));

/** Drives one rival. They attack the goal on the left (-x) and guard the one on the right. */
export function stepRival(rival: Rival, ball: Prop, city: City, dt: number) {
  const { car } = rival;
  const goal = { x: PITCH.x - PITCH.w, z: PITCH.z };
  let to = { x: ball.x, z: ball.z };
  let push = 0.85;
  if (rival.keeper && ball.x < PITCH.x + 12) {
    // Waits in front of its goal, on the side of the ball.
    to = { x: PITCH.x + PITCH.w - 5, z: PITCH.z + Math.max(-6, Math.min(6, (ball.z - PITCH.z) * 0.5)) };
    if (Math.hypot(to.x - car.x, to.z - car.z) < 3) push = 0;
  } else {
    const away = Math.hypot(ball.x - goal.x, ball.z - goal.z) || 1;
    const behind = { x: ball.x + ((ball.x - goal.x) / away) * 7, z: ball.z + ((ball.z - goal.z) / away) * 7 };
    // First get behind the ball, then go through it.
    if (car.x < ball.x + 1.5) to = { x: behind.x, z: behind.z + (car.z > ball.z ? 5 : -5) };
  }
  const aim = Math.atan2(to.x - car.x, to.z - car.z) - car.heading;
  const turn = Math.atan2(Math.sin(aim), Math.cos(aim));
  const speed = Math.hypot(car.vx, car.vz);
  rival.stuck = push && speed < 1.5 ? rival.stuck + dt : 0;
  if (rival.stuck > 0.8) Object.assign(rival, { stuck: 0, back: 0.9 });
  rival.back = Math.max(0, rival.back - dt);
  const input: Input = {
    throttle: rival.back ? -1 : speed > RIVAL_SPEED ? 0 : push * (Math.abs(turn) > 1.2 ? 0.55 : 1),
    steer: Math.max(-1, Math.min(1, -turn * 2)) * (rival.back ? -1 : 1),
    boost: false,
    jump: false,
  };
  stepCar(car, input, city, dt);
}

/** Two cars that touch push each other away. Returns how hard. */
export function bumpCars(a: Car, b: Car) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const far = Math.hypot(dx, dz) || 0.01;
  if (far > 3.4 || Math.abs(a.y - b.y) > 1.6) return 0;
  const [nx, nz] = [dx / far, dz / far];
  const gap = (3.4 - far) / 2;
  a.x -= nx * gap;
  a.z -= nz * gap;
  b.x += nx * gap;
  b.z += nz * gap;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return 0;
  const share = closing * 0.75;
  a.vx -= share * nx;
  a.vz -= share * nz;
  b.vx += share * nx;
  b.vz += share * nz;
  return closing;
}

/** Cars push the ball up a little with every touch. Without this it climbs over the wall. */
export function holdDown(ball: Prop) {
  ball.vy = Math.min(ball.vy, 5);
  if (ball.y > 3.3) Object.assign(ball, { y: 3.3, vy: Math.min(0, ball.vy) });
}

/** Close to a wall, where a ball can get stuck between cars. */
export const atWall = (ball: Prop) =>
  Math.abs(ball.x - PITCH.x) > PITCH.w - 5 || Math.abs(ball.z - PITCH.z) > PITCH.d - 5;

/** 'mine' when the player scored, 'theirs' when the rivals did, 'out' when the ball got away. */
export function whereIs(ball: Prop): 'mine' | 'theirs' | 'out' | undefined {
  const [dx, dz] = [ball.x - PITCH.x, ball.z - PITCH.z];
  if (Math.abs(dz) < PITCH.goal && Math.abs(dx) > PITCH.w + 1) return dx > 0 ? 'mine' : 'theirs';
  return Math.abs(dx) > PITCH.w + 3 || Math.abs(dz) > PITCH.d + 3 ? 'out' : undefined;
}
