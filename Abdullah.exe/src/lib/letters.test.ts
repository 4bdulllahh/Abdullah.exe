import { expect, test } from 'vitest';
import { drop, makeLetter, smash, step, type World } from './letters';

const world: World = { left: -500, right: 500, floor: -400, mouse: null };
const run = (letters: ReturnType<typeof makeLetter>[], seconds: number, w = world) => {
  for (let i = 0; i < seconds * 60; i++) step(letters, w, 1 / 60);
};
const row = () => [-200, -100, 0, 100, 200].map((x) => makeLetter(x, 0, 45));

test('letters stay at home until something happens', () => {
  const letters = row();
  run(letters, 1);
  for (const l of letters) expect([l.x, l.y]).toEqual([l.home.x, l.home.y]);
});

test('a smash sends letters flying inside the walls, then they all come home upright', () => {
  const letters = row();
  smash(letters, 10, -20, 900);
  for (let i = 0; i < 180; i++) {
    step(letters, world, 1 / 60);
    for (const l of letters) {
      expect(l.y).toBeGreaterThan(world.floor - 60);
      expect(Math.abs(l.x)).toBeLessThan(560);
    }
  }
  expect(letters.some((l) => Math.hypot(l.x - l.home.x, l.y - l.home.y) > 100)).toBe(true);
  run(letters, 5);
  for (const l of letters) {
    expect(Math.hypot(l.x - l.home.x, l.y - l.home.y)).toBeLessThan(1);
    expect(Math.abs(Math.sin(l.rz / 2)) + Math.abs(Math.sin(l.rx / 2))).toBeLessThan(0.01);
  }
});

test('a smash only reaches nearby letters', () => {
  const letters = row();
  smash(letters, -200, 0, 150);
  expect(letters.map((l) => l.loose > 0)).toEqual([true, true, false, false, false]);
});

test('letters lean away from the mouse', () => {
  const [l] = [makeLetter(0, 0, 45)];
  run([l], 1, { ...world, mouse: { x: 40, y: 0 } });
  expect(l.x).toBeLessThan(-2);
});

test('a fast letter in the hand knocks others off, and is thrown when let go', () => {
  const [a, b] = [makeLetter(0, 0, 45), makeLetter(60, 0, 45)];
  Object.assign(a, { held: true, vx: 800 });
  step([a, b], world, 1 / 60);
  expect(b.loose).toBeGreaterThan(0);
  drop(a);
  step([a, b], world, 1 / 60);
  expect(a.held).toBe(false);
  expect(a.loose).toBeGreaterThan(0);
});
