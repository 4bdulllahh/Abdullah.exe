import { expect, test } from 'vitest';
import { makeGearbox, stepGearbox, type EngineState } from './gearbox';

const run = (box = makeGearbox(), state: Partial<EngineState> = {}, seconds = 1) => {
  let puffs = 0;
  for (let i = 0; i < seconds * 60; i++) {
    if (stepGearbox(box, { speed: 0, throttle: 0, loose: false, ...state }, 1 / 60)) puffs++;
  }
  return { box, puffs };
};

test('idles when parked and revs when the pedal goes down', () => {
  expect(run().box.revs).toBeLessThan(0.01);
  expect(run(undefined, { throttle: 1 }).box.revs).toBeGreaterThan(0.2);
});

test('goes up through the gears with speed and back down again', () => {
  const box = makeGearbox();
  const gears: number[] = [];
  for (let speed = 0; speed <= 34; speed += 0.2) gears.push(run(box, { speed, throttle: 1 }, 0.05).box.gear);
  expect(Math.max(...gears)).toBe(3);
  expect(gears).toEqual([...gears].sort());
  expect(run(box, { speed: 0 }, 2).box.gear).toBe(0);
});

test('does not jump between two gears at a steady speed', () => {
  for (let speed = 1; speed < 60; speed += 1.3) {
    const { box } = run(undefined, { speed, throttle: 1 }, 3);
    const settled = box.gear;
    for (let i = 0; i < 120; i++) {
      stepGearbox(box, { speed, throttle: 1, loose: false }, 1 / 60);
      expect(box.gear).toBe(settled);
    }
  }
});

test('the turbo lets go once when you lift', () => {
  const { box } = run(undefined, { speed: 30, throttle: 1 }, 3);
  expect(box.turbo).toBeGreaterThan(0.45);
  expect(run(box, { speed: 30 }, 1).puffs).toBe(1);
});
