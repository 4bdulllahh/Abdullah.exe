import { expect, test } from 'vitest';
import { forwardSpeed, makeCar, stepCar, stepProps, type City, type Input, type Prop } from './car';

const EMPTY: City = { boxes: [], ramps: [], half: 500 };
const idle: Input = { throttle: 0, steer: 0, boost: false, jump: false };
const run = (car = makeCar(0, 0, 0), input: Partial<Input> = {}, city = EMPTY, seconds = 1) => {
  for (let i = 0; i < seconds * 120; i++) stepCar(car, { ...idle, ...input }, city, 1 / 120);
  return car;
};

test('drives forward, reverses and has a top speed', () => {
  expect(run(undefined, { throttle: 1 }).z).toBeGreaterThan(5);
  expect(run(undefined, { throttle: -1 }).z).toBeLessThan(-5);
  const top = forwardSpeed(run(undefined, { throttle: 1 }, EMPTY, 8));
  expect(top).toBeGreaterThan(30);
  expect(top).toBeLessThan(40);
  expect(forwardSpeed(run(undefined, { throttle: 1, boost: true }, EMPTY, 2))).toBeGreaterThan(top + 10);
});

test('turning right goes right as seen from behind the car', () => {
  expect(run(undefined, { throttle: 1, steer: 1 }).x).toBeLessThan(-1);
  expect(run(undefined, { throttle: 1, steer: -1 }).x).toBeGreaterThan(1);
});

test('stands still when nothing is pressed', () => {
  expect(run()).toMatchObject({ x: 0, y: 0, z: 0, heading: 0 });
});

test('never drives through a building or out of the city', () => {
  const city: City = { ...EMPTY, half: 60, boxes: [{ x: 0, z: 30, w: 6, d: 6, top: 15 }] };
  expect(run(undefined, { throttle: 1, boost: true }, city, 4).z).toBeLessThanOrEqual(24 - 1.69);
  const out = run(makeCar(20, 0, 0), { throttle: 1, boost: true }, city, 5);
  expect(out.z).toBeLessThanOrEqual(60);
});

test('flies off a ramp and lands again', () => {
  const city: City = { ...EMPTY, ramps: [{ x: 0, z: 20, w: 3, d: 4, top: 3, dir: 0 }] };
  const car = makeCar(0, 0, 0);
  let highest = 0;
  for (let i = 0; i < 480; i++) {
    stepCar(car, { ...idle, throttle: 1 }, city, 1 / 120);
    highest = Math.max(highest, car.y);
  }
  expect(highest).toBeGreaterThan(3.5);
  expect(car).toMatchObject({ y: 0, grounded: true });
});

test('the high side of a ramp is a wall', () => {
  const city: City = { ...EMPTY, ramps: [{ x: 0, z: 20, w: 3, d: 4, top: 3, dir: 2 }] };
  expect(run(undefined, { throttle: 1 }, city, 3).z).toBeLessThan(16.5);
});

test('jumps once, not forever', () => {
  const car = makeCar(0, 0, 0);
  stepCar(car, { ...idle, jump: true }, EMPTY, 1 / 120);
  expect(car.grounded).toBe(false);
  expect(run(car, {}, EMPTY, 2)).toMatchObject({ y: 0, grounded: true });
});

test('knocks things over and they come to rest', () => {
  const crate: Prop = {
    x: 0,
    y: 1,
    z: 8,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: 1,
    mass: 0.1,
    bounce: 0.3,
    asleep: true,
  };
  const car = makeCar(0, 0, 0);
  for (let i = 0; i < 1200; i++) {
    stepCar(car, { ...idle, throttle: i < 80 ? 1 : 0 }, EMPTY, 1 / 120);
    stepProps([crate], car, EMPTY, 1 / 120);
  }
  expect(crate.z).toBeGreaterThan(10);
  expect(crate.asleep).toBe(true);
  expect(Object.values(crate).every((v) => typeof v === 'boolean' || Number.isFinite(v))).toBe(true);
});

test('the boost runs out, and drifting fills it again', () => {
  const car = run(undefined, { throttle: 1, boost: true }, EMPTY, 3);
  expect(car.boost).toBeLessThan(0.05); // Empty after 2.4 seconds, then it slowly fills.
  run(car, { throttle: 1, steer: 1, jump: true }, EMPTY, 2);
  expect(car.drifting).toBe(true);
  expect(car.boost).toBeGreaterThan(0.6);
});

test('a drift slides more than a normal corner', () => {
  const slip = (jump: boolean) => {
    const car = run(run(undefined, { throttle: 1 }, EMPTY, 2), { throttle: 1, steer: 1, jump }, EMPTY, 0.6);
    return Math.abs(car.vx * Math.cos(car.heading) - car.vz * Math.sin(car.heading));
  };
  expect(slip(true)).toBeGreaterThan(slip(false) * 1.5);
});

test('flips once per jump and always ends the right way up', () => {
  const car = makeCar(0, 0, 0);
  run(car, { jump: true }, EMPTY, 0.1);
  run(car, {}, EMPTY, 0.1);
  run(car, { jump: true }, EMPTY, 0.1);
  expect(car.flip).toBeGreaterThan(0);
  expect(run(car, {}, EMPTY, 2)).toMatchObject({ flip: 0, grounded: true, flipped: false });
});

test('an empty boost stays off until the button is let go', () => {
  const car = run(undefined, { throttle: 1, boost: true }, EMPTY, 3);
  for (let i = 0; i < 600; i++) {
    stepCar(car, { throttle: 1, steer: 0, boost: true, jump: false }, EMPTY, 1 / 120);
    expect(car.boosting).toBe(false);
  }
  stepCar(car, { throttle: 1, steer: 0, boost: false, jump: false }, EMPTY, 1 / 120);
  stepCar(car, { throttle: 1, steer: 0, boost: true, jump: false }, EMPTY, 1 / 120);
  expect(car.boosting).toBe(true);
});
