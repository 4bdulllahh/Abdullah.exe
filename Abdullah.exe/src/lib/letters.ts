/** Movement of the 3D headline letters. Units are CSS pixels and seconds, with y pointing up. */
export interface Letter {
  home: { x: number; y: number };
  radius: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Rotation around x, y and z, and how fast each one turns. */
  rx: number;
  ry: number;
  rz: number;
  wx: number;
  wy: number;
  wz: number;
  /** Seconds left before a knocked-off letter goes home. 0 means it is at home. */
  loose: number;
  held: boolean;
}

export interface World {
  left: number;
  right: number;
  floor: number;
  /** Where the mouse is, or null when it is away. */
  mouse: { x: number; y: number } | null;
}

const GRAVITY = 2600;
const BOUNCE = 0.5;
const LOOSE_FOR = 3.2;
const STIFF = 130;
const DAMP = 13;
const TAU = Math.PI * 2;

export function makeLetter(x: number, y: number, radius: number): Letter {
  const still = { z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0 };
  return { home: { x, y }, radius, x, y, ...still, loose: 0, held: false };
}

/** Blasts letters away from a point. Closer ones fly harder. */
export function smash(letters: Letter[], x: number, y: number, reach: number, random = Math.random) {
  for (const l of letters) {
    const dx = l.x - x;
    const dy = l.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance > reach) continue;
    const force = 500 + 1300 * (1 - distance / reach);
    l.vx = (dx / distance) * force + (random() - 0.5) * 300;
    l.vy = (dy / distance) * force * 0.6 + 700 + random() * 300;
    l.vz = random() * 500;
    l.wx = (random() - 0.5) * 14;
    l.wy = (random() - 0.5) * 14;
    l.wz = (random() - 0.5) * 14;
    l.loose = LOOSE_FOR + random() * 0.8;
  }
}

export function drop(l: Letter) {
  l.held = false;
  l.loose = LOOSE_FOR;
  l.wz = -l.vx / 220;
  l.wx = -l.vy / 400;
}

/** Turns an angle into the nearest equal one, so a letter never unwinds several full spins. */
const shortest = (angle: number) => angle - TAU * Math.round(angle / TAU);

function goHome(l: Letter, mouse: World['mouse'], dt: number) {
  let x = l.home.x;
  let y = l.home.y;
  let z = 0;
  let rx = 0;
  let ry = 0;
  if (mouse) {
    const dx = l.home.x - mouse.x;
    const dy = l.home.y - mouse.y;
    const reach = l.radius * 4.5;
    const near = Math.max(0, 1 - Math.hypot(dx, dy) / reach);
    const away = near * near;
    x += (dx / reach) * away * l.radius * 1.6;
    y += (dy / reach) * away * l.radius * 1.6;
    z = -away * l.radius * 0.8;
    // Everyone turns a little to face the mouse, and close letters turn a lot.
    ry = Math.max(-1, Math.min(1, -dx / 900)) * 0.45 - (dx / reach) * near * 0.9;
    rx = Math.max(-1, Math.min(1, dy / 700)) * 0.35 + (dy / reach) * near * 0.9;
  }
  l.vx += ((x - l.x) * STIFF - l.vx * DAMP) * dt;
  l.vy += ((y - l.y) * STIFF - l.vy * DAMP) * dt;
  l.vz += ((z - l.z) * STIFF - l.vz * DAMP) * dt;
  l.wx += ((rx - shortest(l.rx)) * STIFF - l.wx * DAMP) * dt;
  l.wy += ((ry - shortest(l.ry)) * STIFF - l.wy * DAMP) * dt;
  l.wz += (-shortest(l.rz) * STIFF - l.wz * DAMP) * dt;
}

function fly(l: Letter, world: World, dt: number) {
  l.loose = Math.max(0, l.loose - dt);
  l.vy -= GRAVITY * dt;
  if (l.y - l.radius < world.floor && l.vy < 0) {
    l.y = world.floor + l.radius;
    l.vy = l.vy < -120 ? -l.vy * BOUNCE : 0;
    l.vx *= 0.8;
    l.vz *= 0.7;
    l.wz = -l.vx / l.radius;
    l.wx *= 0.7;
    l.wy *= 0.7;
  }
  if (l.x - l.radius < world.left && l.vx < 0) [l.x, l.vx] = [world.left + l.radius, -l.vx * BOUNCE];
  if (l.x + l.radius > world.right && l.vx > 0) [l.x, l.vx] = [world.right - l.radius, -l.vx * BOUNCE];
  if (l.z < 0 && l.vz < 0) [l.z, l.vz] = [0, -l.vz * BOUNCE];
  if (l.z > 160 && l.vz > 0) [l.z, l.vz] = [160, -l.vz * BOUNCE];
}

/** Keeps flying letters apart. A letter in the visitor's hand knocks the others off. */
function collide(a: Letter, b: Letter) {
  if (!a.loose && !a.held && !b.loose && !b.held) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const gap = Math.hypot(dx, dy) || 1;
  const overlap = (a.radius + b.radius) * 0.85 - gap;
  if (overlap <= 0) return;
  for (const [hand, other] of [
    [a, b],
    [b, a],
  ] as const) {
    if (hand.held && !other.loose && Math.hypot(hand.vx, hand.vy) > 250) {
      other.loose = LOOSE_FOR;
      other.vx = hand.vx * 0.7;
      other.vy = hand.vy * 0.7 + 300;
      other.wz = -other.vx / 120;
    }
  }
  if (!a.loose || !b.loose) return;
  const nx = dx / gap;
  const ny = dy / gap;
  a.x -= (nx * overlap) / 2;
  a.y -= (ny * overlap) / 2;
  b.x += (nx * overlap) / 2;
  b.y += (ny * overlap) / 2;
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing >= 0) return;
  const push = (-(1 + BOUNCE) * closing) / 2;
  a.vx -= nx * push;
  a.vy -= ny * push;
  b.vx += nx * push;
  b.vy += ny * push;
}

export function step(letters: Letter[], world: World, dt: number) {
  for (const l of letters) {
    if (l.held) continue; // The hand moves it.
    if (l.loose) fly(l, world, dt);
    else goHome(l, world.mouse, dt);
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    l.z += l.vz * dt;
    l.rx += l.wx * dt;
    l.ry += l.wy * dt;
    l.rz += l.wz * dt;
  }
  letters.forEach((a, i) => {
    for (let j = i + 1; j < letters.length; j++) collide(a, letters[j]!);
  });
}
