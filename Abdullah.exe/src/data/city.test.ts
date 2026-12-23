import { expect, test } from 'vitest';
import { groundAt } from '../lib/car';
import { CITY, HALF, PARKS, PLACES, START, makeProps, placeNear } from './city';
import { PROJECTS } from './projects';

test('every project and page is in the city exactly once', () => {
  const names = PLACES.map((p) => p.name);
  expect(new Set(names).size).toBe(names.length);
  for (const { name } of PROJECTS) expect(names).toContain(name);
  expect(PLACES.filter((p) => p.landmark)).toHaveLength(7);
});

test('nothing overlaps and everything is inside the wall', () => {
  const spots = [...PLACES, ...PARKS];
  spots.forEach((a, i) => {
    expect(Math.max(Math.abs(a.x), Math.abs(a.z)) + 10).toBeLessThan(HALF);
    for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(25);
  });
});

test('there is one of every kind of park', () => {
  expect(new Set(PARKS.map((p) => p.kind)).size).toBe(5);
});

test('the car starts on open ground with nothing on top of it', () => {
  expect(groundAt(CITY, START.x, START.z, 0)).toBe(0);
  expect(placeNear(START.x, START.z)).toBeUndefined();
  for (const prop of makeProps()) expect(Math.hypot(prop.x - START.x, prop.z - START.z)).toBeGreaterThan(4);
});

test('a building is found from the road beside it', () => {
  for (const place of PLACES) expect(placeNear(place.x + place.size + 4, place.z)?.id).toBe(place.id);
});
