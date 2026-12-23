/** Driving physics for the city game. No three.js in here, so it can be tested. Units are roughly metres. */

export interface Box {
  x: number;
  z: number;
  /** Half sizes. */
  w: number;
  d: number;
  top: number;
  /** The underside. Without it the box stands on the ground, with it there is room below. */
  base?: number;
}

/** A wedge that climbs towards `dir`: 0 is +z, 1 is +x, 2 is -z, 3 is -x. */
export interface Ramp extends Box {
  dir: 0 | 1 | 2 | 3;
}

export interface Prop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  /** Compared with the car, which is 1. */
  mass: number;
  bounce: number;
  asleep: boolean;
}

export interface Car {
  x: number;
  y: number;
  z: number;
  /** 0 looks along +z. */
  heading: number;
  vx: number;
  vy: number;
  vz: number;
  steer: number;
  grounded: boolean;
  /** Fuel for the boost, from 0 to 1. Style fills it up. */
  boost: number;
  boosting: boolean;
  /** The boost ran dry. It works again after letting go of the button. */
  spent: boolean;
  drifting: boolean;
  /** Seconds since the wheels left the ground. */
  air: number;
  /** How far through a flip the car is, from 0 to 1. 0 means no flip. */
  flip: number;
  /** x is over the nose or tail, z is a barrel roll. */
  flipAxis: 'x' | 'z';
  flipDir: 1 | -1;
  flipped: boolean;
  /** The jump button was already down, so holding it does not jump again. */
  held: boolean;
  /** The loop it is in, and how far round, in radians. Below zero when driven towards -z. */
  loop?: Loop;
  angle: number;
}

export interface Input {
  throttle: number;
  /** 1 is right. */
  steer: number;
  boost: boolean;
  /** Jumps, drifts when steering at speed, and flips in the air. */
  jump: boolean;
}

/** A vertical loop. Towards +z it starts at `x` and comes out `shift` further to the right. Towards -z it is the other way round. */
export interface Loop {
  x: number;
  z: number;
  radius: number;
  shift: number;
}

/** How the ground feels: grip against sliding, and how much of the engine gets through. */
export interface Feel {
  grip: number;
  pace: number;
}

export interface City {
  boxes: Box[];
  ramps: Ramp[];
  loops?: Loop[];
  /** Height of the bare ground, for something at height y. Flat when left out. */
  terrain?: (x: number, z: number, y: number) => number;
  feel?: (x: number, z: number) => Feel;
  /** Distance from the middle to the outer wall. */
  half: number;
}

export const CAR_RADIUS = 1.7;
const GRAVITY = 38;
const ACCELERATION = 38;
const BOOST = 66;
const DRAG = 1.1;
const GRIP = 5;
const JUMP = 15;
const DRIFT_GRIP = 1.7;
const DRIFT_SPEED = 11; // Slower than this, the button jumps instead.
const FLIP_TIME = 0.62;
const STEP_UP = 0.9; // Higher than this is a wall.

export const makeCar = (x: number, z: number, heading: number): Car => ({
  x,
  y: 0,
  z,
  heading,
  vx: 0,
  vy: 0,
  vz: 0,
  steer: 0,
  grounded: true,
  boost: 1,
  boosting: false,
  spent: false,
  drifting: false,
  air: 0,
  flip: 0,
  flipAxis: 'x',
  flipDir: 1,
  flipped: false,
  held: false,
  angle: 0,
});

export const forwardSpeed = (car: Car) => car.vx * Math.sin(car.heading) + car.vz * Math.cos(car.heading);

function rampHeight(ramp: Ramp, x: number, z: number) {
  const dx = x - ramp.x;
  const dz = z - ramp.z;
  if (Math.abs(dx) > ramp.w || Math.abs(dz) > ramp.d) return -Infinity;
  const along = [dz / ramp.d, dx / ramp.w, -dz / ramp.d, -dx / ramp.w][ramp.dir]!;
  return ((along + 1) / 2) * ramp.top;
}

/** The height of the floor under a point, for something at height y. Roofs only count from above. */
export function groundAt(city: City, x: number, z: number, y: number) {
  let ground = city.terrain?.(x, z, y) ?? 0;
  for (const ramp of city.ramps) ground = Math.max(ground, rampHeight(ramp, x, z));
  for (const box of city.boxes) {
    if (y >= box.top - 0.4 && Math.abs(x - box.x) <= box.w && Math.abs(z - box.z) <= box.d) {
      ground = Math.max(ground, box.top);
    }
  }
  return ground;
}

type Body = { x: number; y: number; z: number; vx: number; vz: number };

/** Pushes a round body out of walls. Returns how hard it hit. */
function hitWalls(body: Body, radius: number, city: City, bounce: number) {
  let hit = 0;
  const stop = (nx: number, nz: number, depth: number) => {
    body.x += nx * depth;
    body.z += nz * depth;
    const into = body.vx * nx + body.vz * nz;
    if (into >= 0) return;
    body.vx -= nx * into * (1 + bounce);
    body.vz -= nz * into * (1 + bounce);
    hit = Math.max(hit, -into);
  };

  for (const box of city.boxes) {
    if (body.y >= box.top - 0.4 || (box.base !== undefined && body.y + 1.6 < box.base)) continue;
    const dx = body.x - box.x;
    const dz = body.z - box.z;
    const nearX = Math.max(-box.w, Math.min(box.w, dx));
    const nearZ = Math.max(-box.d, Math.min(box.d, dz));
    const distance = Math.hypot(dx - nearX, dz - nearZ);
    if (distance >= radius) continue;
    if (distance > 0) {
      stop((dx - nearX) / distance, (dz - nearZ) / distance, radius - distance);
      continue;
    }
    // The middle is already inside, so leave by the nearest side.
    const outX = box.w - Math.abs(dx);
    const outZ = box.d - Math.abs(dz);
    if (outX < outZ) stop(Math.sign(dx) || 1, 0, outX + radius);
    else stop(0, Math.sign(dz) || 1, outZ + radius);
  }

  const limit = city.half - radius;
  if (Math.abs(body.x) > limit) stop(-Math.sign(body.x), 0, Math.abs(body.x) - limit);
  if (Math.abs(body.z) > limit) stop(0, -Math.sign(body.z), Math.abs(body.z) - limit);
  return hit;
}

const LOOP_SPEED = 17; // Slower than this and the car does not make it round.

/** Carries the car round a loop. It keeps its speed, minus a little for the climb. */
function rideLoop(car: Car, loop: Loop, dt: number) {
  const way = Math.sign(car.vz);
  const speed = Math.max(LOOP_SPEED, Math.hypot(car.vx, car.vz) - 3 * dt);
  car.angle += way * (speed / loop.radius) * dt;
  const done = Math.abs(car.angle) >= Math.PI * 2;
  const angle = done ? way * Math.PI * 2 : car.angle;
  // Right is -x for a car that looks along +z.
  car.x = loop.x - loop.shift * (angle / (Math.PI * 2) + (way < 0 ? 1 : 0));
  car.y = loop.radius * (1 - Math.cos(angle));
  car.z = loop.z + loop.radius * Math.sin(angle);
  car.vx = 0;
  car.vz = way * speed;
  car.heading = way < 0 ? Math.PI : 0;
  if (!done) return;
  car.loop = undefined;
  car.angle = 0;
  car.y = 0;
  car.grounded = true;
  car.boost = Math.min(1, car.boost + 0.5);
}

/** Moves the car. Returns how hard it hit a wall, for the sound and the shake. */
export function stepCar(car: Car, input: Input, city: City, dt: number) {
  if (car.loop) {
    rideLoop(car, car.loop, dt);
    return 0;
  }
  const feel = car.grounded ? city.feel?.(car.x, car.z) : undefined;
  const sin = Math.sin(car.heading);
  const cos = Math.cos(car.heading);
  car.steer += (input.steer - car.steer) * Math.min(1, dt * 10);
  const pressed = input.jump && !car.held;
  car.held = input.jump;
  const fill = (amount: number) => (car.boost = Math.min(1, car.boost + amount));
  if (!input.boost) car.spent = false;
  car.boosting = input.boost && input.throttle >= 0 && !car.spent && car.boost > 0;
  if (car.boosting) {
    car.boost = Math.max(0, car.boost - 0.42 * dt);
    car.spent = car.boost === 0;
  } else fill(0.03 * dt);

  if (car.grounded) {
    const speed = forwardSpeed(car);
    car.air = 0;
    car.flipped = false;
    car.drifting =
      input.jump && (car.drifting ? speed > 5 : speed > DRIFT_SPEED && Math.abs(input.steer) > 0.3);
    if (car.drifting) fill(0.34 * dt);
    const push = (car.boosting ? BOOST : input.throttle * ACCELERATION) * (feel?.pace ?? 1) * dt;
    // Tyres roll forward but resist sliding sideways. The rest of the slide is the drift.
    const slide = Math.exp(-(car.drifting ? DRIFT_GRIP : GRIP) * (feel?.grip ?? 1) * dt);
    const sideX = car.vx - sin * speed;
    const sideZ = car.vz - cos * speed;
    const drag = Math.exp(-DRAG * dt);
    // A drift turns most of the lost sideways speed into forward speed, so it stays fast.
    const kept = car.drifting ? Math.hypot(sideX, sideZ) * (1 - slide) * 0.75 : 0;
    car.vx = (sin * (speed + push + kept) + sideX * slide) * drag;
    car.vz = (cos * (speed + push + kept) + sideZ * slide) * drag;
    const turn = Math.max(-1, Math.min(1, speed / 9)) / (1 + Math.abs(speed) / 70);
    car.heading -= car.steer * (car.drifting ? 3.1 : 2.7) * turn * dt;
    if (pressed && !car.drifting) {
      car.vy = JUMP;
      car.grounded = false;
    }
  } else {
    car.air += dt;
    car.drifting = false;
    car.heading -= car.steer * 1.3 * dt;
    fill(0.12 * dt);
    if (car.boosting) {
      car.vx += Math.sin(car.heading) * 22 * dt;
      car.vz += Math.cos(car.heading) * 22 * dt;
    }
    if (pressed && !car.flipped) {
      car.flipped = true;
      car.flip = 0.001;
      car.flipAxis = Math.abs(input.steer) > 0.4 ? 'z' : 'x';
      // Turning a positive way round x drops the nose, round z it rolls to the left.
      const forward = car.flipAxis === 'z' ? input.steer > 0 : input.throttle >= 0;
      car.flipDir = forward ? 1 : -1;
      car.vy = Math.max(car.vy, 0) + 9;
      fill(0.25);
    }
  }
  if (car.flip > 0) {
    car.flip += dt / FLIP_TIME;
    if (car.flip >= 1) car.flip = 0;
  }

  const oldX = car.x;
  const oldZ = car.z;
  const oldGround = groundAt(city, oldX, oldZ, car.y);
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  for (const loop of city.loops ?? []) {
    const way = Math.sign(car.vz);
    const lane = way < 0 ? loop.x - loop.shift : loop.x;
    const enters = (oldZ - loop.z) * way < 0 && (car.z - loop.z) * way >= 0 && Math.abs(car.x - lane) < 3.5;
    if (enters && car.y < 1 && car.vz * way > LOOP_SPEED && Math.cos(car.heading) * way > 0.8) {
      car.loop = loop;
      car.angle = 0;
      car.drifting = false;
      return 0;
    }
  }
  const [freeX, freeZ] = [car.x, car.z];
  let hit = hitWalls(car, CAR_RADIUS, city, 0.4);
  // Caught on a corner: turns past it, instead of standing there with spinning wheels.
  const [outX, outZ] = [car.x - freeX, car.z - freeZ];
  if (input.throttle > 0 && Math.min(Math.abs(outX), Math.abs(outZ)) > 1e-6) {
    const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
    if (outX * sin + outZ * cos < 0) car.heading += Math.sign(outX * cos - outZ * sin) * 2.5 * dt;
  }

  let ground = groundAt(city, car.x, car.z, car.y);
  if (ground - car.y > STEP_UP) {
    // The high side of a ramp.
    car.x = oldX;
    car.z = oldZ;
    hit = Math.max(hit, Math.hypot(car.vx, car.vz));
    car.vx *= -0.35;
    car.vz *= -0.35;
    ground = oldGround;
  }

  // Wheels stay down on a slope, but not after a climb: the end of a ramp should throw the car.
  const follow = car.vy > 3 ? 0.12 : 0.12 + Math.hypot(car.vx, car.vz) * dt * 0.9;
  if (car.grounded && ground >= car.y - follow) {
    // Remember how fast the ramp lifts the car, so it flies off the end.
    car.vy = Math.min(24, Math.max(0, (ground - oldGround) / dt));
    car.y = ground;
    return hit;
  }
  car.vy -= GRAVITY * dt;
  car.y += car.vy * dt;
  car.grounded = car.y <= ground;
  if (car.grounded) {
    car.y = ground;
    car.vy = 0;
  }
  return hit;
}

/** Lets a car knock one loose thing away. */
export function hitProp<T extends Prop>(
  prop: T,
  car: Car,
  onHit?: (prop: T, strength: number, byCar: boolean) => void,
) {
  const dx = prop.x - car.x;
  const dy = prop.y - (car.y + 0.8);
  const dz = prop.z - car.z;
  const reach = prop.radius + CAR_RADIUS;
  const distance = Math.hypot(dx, dy, dz) || 0.001;
  if (distance < reach) {
    const nx = dx / distance;
    const nz = dz / distance;
    prop.x += nx * (reach - distance);
    prop.z += nz * (reach - distance);
    const closing = (car.vx - prop.vx) * nx + (car.vz - prop.vz) * nz;
    if (closing > 0) {
      const push = (1.5 * closing) / (1 + prop.mass);
      prop.vx += push * nx;
      prop.vz += push * nz;
      prop.vy += push * 0.45;
      car.vx -= push * prop.mass * nx;
      car.vz -= push * prop.mass * nz;
      onHit?.(prop, closing, true);
    }
    prop.asleep = false;
  }
}

/** Moves the loose things and lets the car knock them around. `onHit` hears about every knock. */
export function stepProps<T extends Prop>(
  props: T[],
  car: Car,
  city: City,
  dt: number,
  onHit?: (prop: T, strength: number, byCar: boolean) => void,
) {
  for (const prop of props) {
    hitProp(prop, car, onHit);
    if (prop.asleep) continue;

    prop.vy -= GRAVITY * dt;
    prop.x += prop.vx * dt;
    prop.y += prop.vy * dt;
    prop.z += prop.vz * dt;
    hitWalls(prop, prop.radius, city, 0.6);
    const floor = groundAt(city, prop.x, prop.z, prop.y) + prop.radius;
    if (prop.y <= floor) {
      prop.y = floor;
      prop.vy = prop.vy < -3 ? -prop.vy * prop.bounce : 0;
      const roll = Math.exp(-(1.8 - prop.bounce) * dt);
      prop.vx *= roll;
      prop.vz *= roll;
      prop.asleep = prop.vy === 0 && Math.hypot(prop.vx, prop.vz) < 0.15;
    }
  }

  for (let i = 0; i < props.length; i++) {
    for (let j = i + 1; j < props.length; j++) {
      const a = props[i]!;
      const b = props[j]!;
      if (a.asleep && b.asleep) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const reach = a.radius + b.radius;
      const distance = Math.hypot(dx, dy, dz);
      if (distance >= reach || distance === 0) continue;
      const [nx, ny, nz] = [dx / distance, dy / distance, dz / distance];
      const share = b.mass / (a.mass + b.mass);
      const gap = reach - distance;
      a.x -= nx * gap * share;
      a.z -= nz * gap * share;
      b.x += nx * gap * (1 - share);
      b.z += nz * gap * (1 - share);
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz;
      if (closing <= 0) continue;
      onHit?.(b, closing, false);
      const push = 1.6 * closing;
      a.vx -= push * share * nx;
      a.vz -= push * share * nz;
      b.vx += push * (1 - share) * nx;
      b.vz += push * (1 - share) * nz;
      a.asleep = false;
      b.asleep = false;
    }
  }
}
