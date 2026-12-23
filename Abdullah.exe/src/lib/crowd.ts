/** People and cats on the pavements. They always jump away in time: nobody gets hurt in this city. */

const PATH = 8.2; // From the middle of a block to where people walk.
const BUILDING = 7.6;
const JUMP_TIME = 0.42;

export interface Walker {
  cat: boolean;
  /** The middle of its block. */
  homeX: number;
  homeZ: number;
  /** Where it is on its walk around the block, from 0 to 4 sides. */
  at: number;
  way: 1 | -1;
  pace: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  /** Seconds left in the air. */
  air: number;
  vx: number;
  vz: number;
  /** Seconds it stands still. */
  rest: number;
  walking: boolean;
}

function pathPoint(w: Walker) {
  const side = Math.floor(w.at) % 4;
  const along = ((w.at % 1) * 2 - 1) * PATH;
  const [x, z] = [
    [along, PATH],
    [PATH, -along],
    [-along, -PATH],
    [-PATH, along],
  ][side]!;
  return { x: w.homeX + x!, z: w.homeZ + z! };
}

export function makeCrowd(blocks: { x: number; z: number }[], people: number, cats: number): Walker[] {
  return Array.from({ length: people + cats }, (_, n) => {
    const { x, z } = blocks[(n * 11) % blocks.length]!;
    const walker: Walker = {
      cat: n >= people,
      homeX: x,
      homeZ: z,
      at: (n * 1.37) % 4,
      way: n % 2 ? 1 : -1,
      pace: 1.5 + (n % 4) * 0.35,
      x: 0,
      y: 0,
      z: 0,
      heading: 0,
      air: 0,
      vx: 0,
      vz: 0,
      rest: n % 3,
      walking: false,
    };
    return Object.assign(walker, pathPoint(walker));
  });
}

interface Danger {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
}

function leap(w: Walker, car: Danger, speed: number) {
  const [fx, fz] = speed > 1 ? [car.vx / speed, car.vz / speed] : [0, 1];
  const [dx, dz] = [w.x - car.x, w.z - car.z];
  // To the side of the car's path they are already on, unless a building is there.
  const near = dx * fz - dz * fx >= 0 ? 1 : -1;
  const reach = w.cat ? 6 : 4.6;
  const free = (side: number) => {
    const x = w.x + fz * side * reach - w.homeX;
    const z = w.z - fx * side * reach - w.homeZ;
    return Math.abs(x) > BUILDING || Math.abs(z) > BUILDING;
  };
  const side = free(near) || !free(-near) ? near : -near;
  w.vx = (fz * side * reach) / JUMP_TIME;
  w.vz = (-fx * side * reach) / JUMP_TIME;
  w.air = JUMP_TIME;
  w.heading = Math.atan2(-dx, -dz);
}

/** `onScare` hears about everyone who has to jump. */
export function stepCrowd(crowd: Walker[], car: Danger, dt: number, onScare?: (w: Walker) => void) {
  const speed = Math.hypot(car.vx, car.vz);
  for (const w of crowd) {
    if (w.air > 0) {
      w.air = Math.max(0, w.air - dt);
      w.x += w.vx * dt;
      w.z += w.vz * dt;
      w.y = Math.sin((w.air / JUMP_TIME) * Math.PI) * 1.5;
      if (!w.air) w.rest = 1.3;
      continue;
    }
    const dx = w.x - car.x;
    const dz = w.z - car.z;
    const far = Math.hypot(dx, dz);
    if (car.y < 4 && far < 26 && speed > 3) {
      const ahead = (dx * car.vx + dz * car.vz) / speed;
      const beside = Math.abs(dx * car.vz - dz * car.vx) / speed;
      // Half a second before the car would be there.
      if ((ahead > -1 && ahead < 3 + speed * 0.5 && beside < 3) || far < 3) {
        leap(w, car, speed);
        onScare?.(w);
        continue;
      }
    }
    w.walking = false;
    w.y = 0;
    if (w.rest > 0) {
      w.rest -= dt;
      continue;
    }
    const goal = pathPoint(w);
    const [gx, gz] = [goal.x - w.x, goal.z - w.z];
    const gap = Math.hypot(gx, gz);
    const move = Math.min(gap, w.pace * (gap > 1 ? 2 : 1) * dt);
    if (gap > 0.01) {
      w.x += (gx / gap) * move;
      w.z += (gz / gap) * move;
      w.heading = Math.atan2(gx, gz);
    }
    if (gap < 0.3) {
      const before = w.at;
      w.at = (w.at + (w.way * w.pace * dt) / (PATH * 2) + 4) % 4;
      // Cats sit down a lot. People stop at corners now and then.
      if (Math.floor(before * (w.cat ? 3 : 1)) !== Math.floor(w.at * (w.cat ? 3 : 1)))
        w.rest = w.cat ? 4 : w.pace;
    }
    w.walking = true;
  }
}

/** A loud horn makes everybody close by hop. */
export function startle(crowd: Walker[], x: number, z: number) {
  for (const w of crowd) {
    if (w.air > 0 || Math.hypot(w.x - x, w.z - z) > 15) continue;
    Object.assign(w, { air: JUMP_TIME, vx: 0, vz: 0, heading: Math.atan2(x - w.x, z - w.z) });
  }
}
