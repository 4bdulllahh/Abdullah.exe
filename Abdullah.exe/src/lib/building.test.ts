import { expect, test } from 'vitest';
import { PROJECTS } from '../data/projects';
import { floorsOf, shapeOf } from './building';

test('the most special kind decides the shape', () => {
  expect(shapeOf({ kinds: ['web', 'games'] })).toBe('games');
  expect(shapeOf({ kinds: ['hardware', 'ai'] })).toBe('hardware');
  expect(shapeOf({ kinds: ['web', 'ai'] })).toBe('ai');
  expect(shapeOf({ kinds: ['web'] })).toBe('web');
  expect(new Set(PROJECTS.map(shapeOf)).size).toBe(5);
});

test('more parts means more floors, within limits', () => {
  const stack = (n: number) => Array.from({ length: n }, () => 'x');
  expect(floorsOf({ stack: stack(1) })).toBe(2);
  expect(floorsOf({ stack: stack(8) })).toBe(4);
  expect(floorsOf({ stack: stack(8), featured: true })).toBe(5);
  expect(floorsOf({ stack: stack(40), featured: true })).toBe(7);
  expect(new Set(PROJECTS.map(floorsOf)).size).toBeGreaterThan(3);
});
