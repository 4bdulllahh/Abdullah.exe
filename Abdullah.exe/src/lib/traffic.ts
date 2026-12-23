import type { Prop } from './car';

/** Cars that drive themselves around the city grid. They stop for each other and for the player. */

const CELL = 34;
const LAST = 7; // Eight roads each way, numbered from 0.
const LANE = 3.3; // From the middle of the road to the middle of a lane.
const MOUTH = 6; // From the middle of a crossing to where it starts.
const DIRS = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const;
const line = (n: number) => (n - 3.5) * CELL;

export interface Traffic extends Prop {
  heading: number;
  /** 0 to 3: +z, +x, -z, -x. */
  dir: number;
  /** The crossing it drives to, or is on. */
  i: number;
  j: number;
  crossing: boolean;
  speed: number;
  cruise: number;
  /** Seconds it has been standing behind something. */
  wait: number;
  sinceHorn: number;
  /** Somebody hit it. It gets back on the road after a while. */
  knocked: boolean;
  dazed: number;
}

const inside = (n: number) => n >= 0 && n <= LAST;
/** Right of a car that looks along +z is -x. */
const right = (dir: number) => [-DIRS[dir]![1], DIRS[dir]![0]] as const;

/** A point in the right lane, before (-1) or after (1) the crossing. */
function lanePoint(i: number, j: number, dir: number, side: number) {
  const [dx, dz] = DIRS[dir]!;
  const [rx, rz] = right(dir);
  return { x: line(i) + dx * MOUTH * side + rx * LANE, z: line(j) + dz * MOUTH * side + rz * LANE };
}

export function makeTraffic(count: number): Traffic[] {
  return Array.from({ length: count }, (_, n) => {
    // Spread over the grid, never two on the same stretch.
    const dir = n % 4;
    const spot = (n * 13 + 5) % 48;
    const along = 1 + (spot % 6);
    const across = Math.floor(spot / 6);
    const [i, j] = dir % 2 ? [along, across] : [across, along];
    const { x, z } = lanePoint(i, j, dir, -1);
    const [dx, dz] = DIRS[dir]!;
    return {
      x: x - dx * 8,
      y: 1.8,
      z: z - dz * 8,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 1.8,
      mass: 0.55,
      bounce: 0.2,
      asleep: true,
      heading: (dir * Math.PI) / 2,
      dir,
      i,
      j,
      crossing: false,
      speed: 0,
      cruise: 9 + ((n * 7) % 5),
      wait: 0,
      sinceHorn: 9,
      knocked: false,
      dazed: 0,
    };
  });
}

const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Puts a car that was hit back on the closest road. False if it is not on one. */
function rejoin(car: Traffic) {
  const nearest = (v: number) => Math.max(0, Math.min(LAST, Math.round(v / CELL + 3.5)));
  const [i, j] = [nearest(car.x), nearest(car.z)];
  const [offX, offZ] = [Math.abs(car.x - line(i)), Math.abs(car.z - line(j))];
  if (Math.min(offX, offZ) > 6.5) return false;
  const vertical = offX < offZ;
  // Keep going the way it points, unless that leaves the city.
  let dir = vertical ? (Math.cos(car.heading) > 0 ? 0 : 2) : Math.sin(car.heading) > 0 ? 1 : 3;
  const ahead = (d: number) => {
    const [dx, dz] = DIRS[d]!;
    const at = vertical ? (car.z / CELL + 3.5) * dz : (car.x / CELL + 3.5) * dx;
    return Math.ceil(at + 0.25) * (dx + dz);
  };
  if (!inside(ahead(dir))) dir = (dir + 2) % 4;
  Object.assign(car, { dir, i: vertical ? i : ahead(dir), j: vertical ? ahead(dir) : j, crossing: false });
  return true;
}

interface Body {
  x: number;
  y: number;
  z: number;
}

/** Moves everybody. `random` gives numbers from 0 to 1. `onHorn` hears about impatient drivers. */
export function stepTraffic(
  cars: Traffic[],
  player: Body,
  dt: number,
  random: () => number,
  onHorn?: (car: Traffic) => void,
) {
  for (const car of cars) {
    car.sinceHorn += dt;
    if (!car.asleep) {
      // The physics move it now.
      if (!car.knocked) Object.assign(car, { knocked: true, dazed: 0, crossing: false });
      car.heading += Math.min(3, Math.hypot(car.vx, car.vz) * 0.25) * dt;
      continue;
    }
    if (car.knocked) {
      car.dazed += dt;
      car.speed = 0;
      if (car.dazed < 2.5) continue;
      const far = Math.hypot(car.x - player.x, car.z - player.z) > 90;
      // Stuck on a pavement: it returns to a road when nobody is looking.
      if (!rejoin(car)) {
        if (!far) continue;
        const { x, z } = lanePoint(4, 4, 0, 1);
        if (cars.some((c) => c !== car && Math.hypot(c.x - x, c.z - z) < 12)) continue;
        Object.assign(car, { x, z, y: car.radius, dir: 0, i: 4, j: 5, crossing: false });
      }
      car.knocked = false;
    }

    let goal = lanePoint(car.i, car.j, car.dir, car.crossing ? 1 : -1);
    if (Math.hypot(goal.x - car.x, goal.z - car.z) < 0.8) {
      if (car.crossing) {
        car.crossing = false;
        car.i += DIRS[car.dir]![0];
        car.j += DIRS[car.dir]![1];
      } else if (!cars.some((c) => c !== car && c.crossing && c.i === car.i && c.j === car.j)) {
        const ways = [0, 0, 1, 3]
          .map((turn) => (car.dir + turn) % 4)
          .filter((d) => inside(car.i + DIRS[d]![0]) && inside(car.j + DIRS[d]![1]));
        car.dir = ways[Math.floor(random() * ways.length)]!;
        car.crossing = true;
      } else {
        car.speed = 0;
        car.vx = car.vz = 0;
        continue;
      }
      goal = lanePoint(car.i, car.j, car.dir, car.crossing ? 1 : -1);
    }

    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    /** How far the first thing in front is. */
    const gapTo = (other: Body) => {
      const dx = other.x - car.x;
      const dz = other.z - car.z;
      const ahead = dx * sin + dz * cos;
      return ahead > 0 && ahead < 14 && Math.abs(dx * cos - dz * sin) < 2.4 ? ahead : Infinity;
    };
    const toPlayer = Math.abs(player.y - (car.y - car.radius)) < 3 ? gapTo(player) : Infinity;
    let gap = toPlayer;
    // Two cars that wait for each other would wait forever.
    if (car.wait < 3) for (const other of cars) if (other !== car) gap = Math.min(gap, gapTo(other));
    const wanted = car.cruise * (car.crossing ? 0.7 : 1) * Math.max(0, Math.min(1, (gap - 5) / 6));
    car.speed += (wanted - car.speed) * Math.min(1, dt * (wanted < car.speed ? 7 : 1.6));
    if (car.speed < 0.4 && gap < 14) car.wait += dt;
    else if (car.wait < 3 || gap === Infinity) car.wait = 0;
    if (toPlayer < 9 && car.speed < 1 && car.sinceHorn > 2.6) {
      car.sinceHorn = random();
      onHorn?.(car);
    }

    const dx = goal.x - car.x;
    const dz = goal.z - car.z;
    const length = Math.hypot(dx, dz) || 1;
    const move = Math.min(length, car.speed * dt);
    car.x += (dx / length) * move;
    car.z += (dz / length) * move;
    // The car that gets hit has to feel how fast it was going.
    car.vx = (dx / length) * car.speed;
    car.vz = (dz / length) * car.speed;
    car.heading += turnTo(car.heading, Math.atan2(dx, dz)) * Math.min(1, dt * car.speed * 0.7);
  }
}
