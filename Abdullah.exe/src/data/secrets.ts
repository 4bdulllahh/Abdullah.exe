import { EDGE, HILL, LOOPS, PORTAL, SKY_DECK, TUNNEL, areaAt, terrainAt } from './world';

/** Hidden things. Coins are remembered by their place in this list, so only add new ones at the end. */
export interface Coin {
  x: number;
  y: number;
  z: number;
}
/** On the ground, unless a height is given. */
const at = (x: number, z: number, y = terrainAt(x, z, 99) + 1.3): Coin => ({ x, y, z });
const loop = LOOPS[0]!;

export const COINS: Coin[] = [
  at(0, 9),
  at(34, 34, 1.4), // Three of the showrooms.
  at(0, -34, 1.4),
  at(34, -34, 1.4),
  at(119, 119),
  at(-119, -119),
  at(81, -172, 7.7), // On the bridge.
  at(72, -212),
  at(-96, -162),
  at(-136, -136),
  at(TUNNEL.x, HILL.z, 1.3),
  at(HILL.x, HILL.z - 3),
  at(-192, -6), // In the barn.
  at(-150, 53),
  at(0, 190, 9.5), // Over the buses.
  at(loop.x - loop.shift / 2, loop.z, loop.radius * 2 - 1.2), // Upside down.
  at(-61, 190),
  at(122, 205),
  at(-169.5, 224),
  at(-219, 93),
  at(200, -140),
  at(SKY_DECK.x - 6, SKY_DECK.z, SKY_DECK.top + 1.3), // Only the UFO gets you here.
  at(SKY_DECK.x, SKY_DECK.z + 6, SKY_DECK.top + 1.3),
  at(SKY_DECK.x + 6, SKY_DECK.z, SKY_DECK.top + 1.3),
];
export const coinArea = ({ x, y, z }: Coin) => (y > 30 ? 'ABOVE THE CITY' : (areaAt(x, z) ?? 'THE CITY'));

/** Where a car that drives into a painted tunnel comes out. */
export function throughPortal(car: { x: number; z: number; vx: number }) {
  if (Math.abs(car.z - PORTAL.z) > PORTAL.half - 1 || Math.abs(car.x) < EDGE - 4.5) return;
  const side = Math.sign(car.x);
  return car.vx * side > 4 ? -side * (EDGE - 7) : undefined;
}

/** Coins the car touches right now. */
export const touching = (car: Coin, taken: Set<number>) =>
  COINS.flatMap((c, i) =>
    !taken.has(i) && Math.hypot(c.x - car.x, c.y - (car.y + 1), c.z - car.z) < 2.9 ? [i] : [],
  );
