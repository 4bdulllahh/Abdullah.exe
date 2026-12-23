import { expect, test } from 'vitest';
import { PLACES, screenOf, HALL } from './city';
import { lineOf, styleOf } from './personality';

test('every building has its own words, short enough for a bubble', () => {
  const first = PLACES.map(({ id }) => lineOf(id, 0));
  expect(new Set(first).size).toBe(PLACES.length);
  for (const { id } of PLACES) for (let i = 0; i < 4; i++) expect(lineOf(id, i).length).toBeLessThan(26);
  // A place without its own line only has the common one.
  for (const { id } of PLACES) expect(lineOf(id, 0), id).not.toBe(lineOf(id, 1));
  expect(new Set(PLACES.map(({ id }) => styleOf(id))).size).toBe(9);
});

test('only slim buildings spin, a wide one would sweep over the pavement', () => {
  for (const place of PLACES) if (styleOf(place.id) === 'spin') expect(place.size).toBeLessThan(6);
});

test('the picture fits on the wall, above the door', () => {
  for (const place of PLACES.filter((p) => p.image)) {
    const { y, tall } = screenOf(place);
    expect(y - tall / 2, place.name).toBeGreaterThan(place.hall ? HALL + 1 : 1.8);
    expect(y + tall / 2, place.name).toBeLessThan(place.height);
  }
});

test('a project with more in it has a taller building than a small one of the same kind', () => {
  const height = (id: string) => PLACES.find((p) => p.id === id)!.height;
  expect(height('leadpulse')).toBeGreaterThan(height('ration') + 4);
  expect(height('paperless')).toBeGreaterThan(height('skillbridge'));
  expect(height('jackarooarena')).toBeGreaterThan(height('hallways'));
});
