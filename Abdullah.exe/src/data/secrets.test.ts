import { expect, test } from 'vitest';
import { groundAt, makeCar, stepCar } from '../lib/car';
import { CITY } from './city';
import { COINS, throughPortal, touching } from './secrets';
import { EDGE, LOOPS, PORTAL, SKY_DECK, UFO, surfaceAt } from './world';

const inWall = (x: number, y: number, z: number, room: number) =>
  CITY.boxes.find(
    (b) => Math.abs(x - b.x) < b.w + room && Math.abs(z - b.z) < b.d + room && y < b.top && y > (b.base ?? 0),
  );

test('a car fits at every coin, and none is under water', () => {
  COINS.forEach(({ x, y, z }, i) => {
    expect(inWall(x, y, z, 1.7), `coin ${i}`).toBeUndefined();
    if (y < 5) expect(surfaceAt(x, z), `coin ${i}`).not.toBe('water');
    // The two in the air belong to the bus jump and the loop.
    if (i !== 14 && i !== 15) expect(y - groundAt(CITY, x, z, y), `coin ${i}`).toBeLessThan(2.2);
  });
});

test('the coins over the buses and in the loop can be caught', () => {
  const catches = (x: number, boost: boolean) => {
    const got = new Set<number>();
    const car = makeCar(x, 120, 0);
    for (let i = 0; i < 700 && car.z < 215; i++) {
      stepCar(car, { throttle: 1, steer: 0, boost, jump: false }, CITY, 1 / 120);
      for (const coin of touching(car, got)) got.add(coin);
    }
    return got;
  };
  expect([false, true].some((boost) => catches(0, boost).has(14))).toBe(true);
  expect(catches(LOOPS[0]!.x, true).has(15)).toBe(true);
});

test('the way to the UFO and to both painted tunnels is free', () => {
  expect(inWall(UFO.x, 1, UFO.z, 4)).toBeUndefined();
  for (const side of [-1, 1]) {
    for (let far = 3; far < 22; far += 2)
      expect(inWall(side * (EDGE - far), 3, PORTAL.z, 2), `${side} ${far}`).toBeUndefined();
    const car = makeCar(side * (EDGE - 20), PORTAL.z, (side * Math.PI) / 2);
    let out: number | undefined;
    for (let i = 0; i < 400 && !out; i++) {
      stepCar(car, { throttle: 1, steer: 0, boost: false, jump: false }, CITY, 1 / 120);
      out = throughPortal(car);
    }
    expect(Math.sign(out!)).toBe(-side);
  }
});

test('a car can stand on the deck in the sky and drive off it', () => {
  const car = { ...makeCar(SKY_DECK.x, SKY_DECK.z, 0), y: SKY_DECK.top };
  for (let i = 0; i < 60; i++)
    stepCar(car, { throttle: 0, steer: 0, boost: false, jump: false }, CITY, 1 / 120);
  expect(car.y).toBeCloseTo(SKY_DECK.top);
  for (let i = 0; i < 900; i++)
    stepCar(car, { throttle: 1, steer: 0, boost: false, jump: false }, CITY, 1 / 120);
  expect(car.y).toBeLessThan(2);
});
