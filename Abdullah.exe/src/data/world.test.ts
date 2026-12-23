import { expect, test } from 'vitest';
import { makeCar, stepCar, type Car, type Input } from '../lib/car';
import { CITY, PLACES, hallAt, makeProps } from './city';
import { AREAS, CLIMB, HILL, LOOPS, RALLY, SEA, areaAt, surfaceAt, terrainAt } from './world';

const STEP = 1 / 120;
const drive = (car: Car, seconds: number, input: Partial<Input> = {}, watch?: (car: Car) => void) => {
  for (let i = 0; i < seconds * 120; i++) {
    stepCar(car, { throttle: 1, steer: 0, boost: false, jump: false, ...input }, CITY, STEP);
    watch?.(car);
  }
  return car;
};

/** Steers from point to point, like someone who knows the road. */
function follow(car: Car, path: [number, number][], seconds: number, watch?: (car: Car) => void) {
  let next = 1;
  for (let i = 0; i < seconds * 120 && next < path.length; i++) {
    const [x, z] = path[next]!;
    if (Math.hypot(x - car.x, z - car.z) < 7) next++;
    let turn = Math.atan2(x - car.x, z - car.z) - car.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const slow = Math.hypot(car.vx, car.vz) > 17;
    const input = {
      throttle: slow ? 0 : 1,
      steer: Math.max(-1, Math.min(1, -turn * 2.5)),
      boost: false,
      jump: false,
    };
    stepCar(car, input, CITY, STEP);
    watch?.(car);
  }
  return next >= path.length;
}

test('the bridge carries the car over the sea to the island', () => {
  let highest = 0;
  const car = drive(makeCar(81, -128, Math.PI), 3.6, {}, (c) => (highest = Math.max(highest, c.y)));
  expect(highest).toBeGreaterThan(6);
  expect(areaAt(car.x, car.z), `${car.x} ${car.y} ${car.z}`).toBe('LIGHTHOUSE ISLAND');
  expect(car.y).toBeGreaterThan(-0.5);
});

test('the sea is deep: a car that drives in goes under', () => {
  expect(drive(makeCar(20, -140, Math.PI), 4).y).toBeLessThan(SEA - 1.5);
});

test('there is room under the bridge deck', () => {
  const car = makeCar(60, -172, Math.PI / 2);
  car.y = terrainAt(60, -172, 0);
  expect(drive(car, 5).x).toBeGreaterThan(90);
});

test('the tunnel goes through the hill, and the hill goes over the tunnel', () => {
  let highest = 0;
  const through = drive(makeCar(HILL.x, -58, 0), 5, {}, (c) => (highest = Math.max(highest, c.y)));
  expect(through.z).toBeGreaterThan(70);
  expect(highest).toBeLessThan(0.5);
  expect(terrainAt(HILL.x, HILL.z, 30)).toBeCloseTo(HILL.top, 0);
});

test('both gravel roads can be driven from start to end', () => {
  expect(follow(makeCar(-140, 0, -Math.PI / 2), RALLY, 90)).toBe(true);
  expect(follow(makeCar(130, -57, Math.PI / 2), CLIMB, 90, (c) => expect(c.y).toBeGreaterThan(-1))).toBe(
    true,
  );
});

test('the loop also works from the other side', () => {
  const [loop] = LOOPS;
  const car = makeCar(loop!.x - loop!.shift, 228, Math.PI);
  let highest = 0;
  for (let i = 0; i < 600 && car.z > 165; i++) {
    stepCar(car, { throttle: 1, steer: 0, boost: false, jump: false }, CITY, 1 / 120);
    highest = Math.max(highest, car.y);
  }
  expect(highest).toBeCloseTo(loop!.radius * 2, 0);
  expect(car).toMatchObject({ angle: 0, grounded: true, loop: undefined });
  expect(Math.abs(car.x - loop!.x)).toBeLessThan(1);
  expect(car.z).toBeLessThan(166);
});

test('the loop turns the car once and lets it out one lane over', () => {
  const [loop] = LOOPS;
  let highest = 0;
  const car = drive(
    makeCar(loop!.x, 160, 0),
    3.6,
    { boost: true },
    (c) => (highest = Math.max(highest, c.y)),
  );
  expect(highest).toBeCloseTo(loop!.radius * 2, 0);
  expect(car).toMatchObject({ angle: 0, grounded: true, loop: undefined });
  expect(car.x).toBeLessThan(loop!.x - loop!.shift + 1);
});

test('the big ramp clears the buses with a boost', () => {
  let hit = 0;
  const car = makeCar(0, 120, 0);
  for (let i = 0; i < 400 && car.z < 215; i++) {
    hit = Math.max(hit, stepCar(car, { throttle: 1, steer: 0, boost: true, jump: false }, CITY, STEP));
  }
  expect(hit).toBeLessThan(5);
  expect(car.z).toBeGreaterThan(205);
});

test('loose things start on dry ground, outside walls', () => {
  for (const { kind, x, y, z, radius } of makeProps()) {
    const where = `${kind} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
    expect(surfaceAt(x, z), where).not.toBe('water');
    const stuck = CITY.boxes.find(
      (b) => Math.abs(x - b.x) < b.w && Math.abs(z - b.z) < b.d && y < b.top && y > (b.base ?? 0),
    );
    expect(stuck, where).toBeUndefined();
    expect(y - radius, where).toBeGreaterThan(-2);
  }
});

test('every area can be found', () => {
  for (const { name, at } of AREAS) expect(areaAt((at[0] + at[2]) / 2, (at[1] + at[3]) / 2)).toBe(name);
  expect(areaAt(0, 0)).toBeUndefined();
});

test('all six showrooms can be driven through without a scratch', () => {
  const halls = PLACES.filter((p) => p.hall);
  expect(halls).toHaveLength(6);
  for (const { name, x, z } of halls) {
    let visited = false;
    let hit = 0;
    const car = makeCar(x, z - 15, 0);
    for (let i = 0; i < 120 * 5 && car.z < z + 11; i++) {
      hit = Math.max(hit, stepCar(car, { throttle: 1, steer: 0, boost: false, jump: false }, CITY, STEP));
      visited ||= hallAt(car.x, car.z)?.name === name;
    }
    expect(hit, name).toBe(0);
    expect(visited, name).toBe(true);
    expect(car.z, name).toBeGreaterThan(z + 10);
  }
});

test('the bridge can be driven from both sides, also close to the rails', () => {
  for (const [z, heading] of [
    [-122, Math.PI],
    [-222, 0],
  ] as const) {
    for (const lane of [-5, -4, -2, 0, 2, 4, 5]) {
      for (const tilt of [-0.15, 0, 0.15]) {
        // Slowly, because a fast car gets past things that stop a slow one.
        const car = makeCar(81 + lane, z, heading + tilt);
        let still = 0;
        for (let i = 0; i < 1000; i++) {
          stepCar(
            car,
            { throttle: Math.hypot(car.vx, car.vz) > 12 ? 0 : 1, steer: 0, boost: false, jump: false },
            CITY,
            STEP,
          );
          still = i > 60 && Math.hypot(car.vx, car.vz) < 0.5 ? still + STEP : 0;
          if (Math.abs(car.z + 172) < 40)
            expect(still, `lane ${lane} tilt ${tilt} at ${car.x} ${car.z}`).toBeLessThan(1);
        }
      }
    }
  }
});
