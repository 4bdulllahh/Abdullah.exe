import { expect, test } from 'vitest';
import { CITY, PARKS, PLACES } from '../data/city';
import { makeCar, stepProps } from './car';
import { makeCrowd, startle, stepCrowd } from './crowd';
import { makeTraffic, stepTraffic } from './traffic';

/** The same dice in every run. */
const dice = () => {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};
const away = makeCar(200, 200, 0);
const onRoad = (v: number) => Math.abs(v - (Math.round(v / 34 - 0.5) + 0.5) * 34) < 7;

test('traffic stays on the roads, keeps moving and does not drive into itself', () => {
  const cars = makeTraffic(22);
  const random = dice();
  const travelled = cars.map(() => 0);
  let touching = 0;
  let lost = 0;
  for (let i = 0; i < 60 * 180; i++) {
    const before = cars.map(({ x, z }) => [x, z] as const);
    stepTraffic(cars, away, 1 / 60, random);
    cars.forEach((c, n) => {
      travelled[n]! += Math.hypot(c.x - before[n]![0], c.z - before[n]![1]);
      if (!onRoad(c.x) && !onRoad(c.z)) lost++;
      for (const o of cars.slice(n + 1)) if (Math.hypot(c.x - o.x, c.z - o.z) < 2.4) touching++;
    });
  }
  expect(lost).toBe(0);
  expect(Math.min(...travelled)).toBeGreaterThan(500);
  expect(touching / (60 * 180)).toBeLessThan(0.02);
});

test('a car stops behind the player and gets impatient', () => {
  const [car] = makeTraffic(1);
  const player = { x: car!.x, y: 0, z: car!.z + 14 };
  let horns = 0;
  for (let i = 0; i < 60 * 8; i++) stepTraffic([car!], player, 1 / 60, dice(), () => horns++);
  expect(player.z - car!.z).toBeGreaterThan(4);
  expect(horns).toBeGreaterThan(1);
});

test('a car that gets hit slides away and drives on later', () => {
  const cars = makeTraffic(1);
  const [car] = cars;
  const player = makeCar(car!.x, car!.z - 6, 0);
  player.vz = 30;
  for (let i = 0; i < 240; i++) {
    player.z += player.vz / 120;
    stepProps(cars, player, CITY, 1 / 120);
    stepTraffic(cars, player, 1 / 120, dice());
  }
  expect(car!.knocked).toBe(true);
  for (let i = 0; i < 120 * 20; i++) {
    stepProps(cars, away, CITY, 1 / 120);
    stepTraffic(cars, away, 1 / 120, dice());
  }
  expect(car).toMatchObject({ knocked: false, asleep: true });
  expect(onRoad(car!.x) || onRoad(car!.z)).toBe(true);
});

test('nobody is ever hit, whatever the speed', () => {
  const blocks = [...PLACES, ...PARKS];
  let jumps = 0;
  let closest = Infinity;
  for (const speed of [8, 20, 35, 60]) {
    for (const side of [8.2, 9, -8.2]) {
      const crowd = makeCrowd(blocks, 120, 20);
      const car = { x: 34 + side, y: 0, z: -140, vx: 0, vz: speed };
      while (car.z < 140) {
        car.z += speed / 60;
        stepCrowd(crowd, car, 1 / 60, () => jumps++);
        for (const w of crowd) closest = Math.min(closest, Math.hypot(w.x - car.x, w.z - car.z));
      }
    }
  }
  expect(closest).toBeGreaterThan(1.7);
  expect(jumps).toBeGreaterThan(20);
});

test('people walk around their block, not through the building, and hop at a horn', () => {
  const crowd = makeCrowd([{ x: 0, z: 0 }], 6, 2);
  for (let i = 0; i < 60 * 60; i++) {
    stepCrowd(crowd, away, 1 / 60);
    for (const w of crowd) expect(Math.max(Math.abs(w.x), Math.abs(w.z))).toBeGreaterThan(7.6);
  }
  startle(crowd, 0, 0);
  expect(crowd.every((w) => w.air > 0)).toBe(true);
});
