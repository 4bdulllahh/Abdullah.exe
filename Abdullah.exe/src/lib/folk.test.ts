import { expect, test } from 'vitest';
import { makePerson, neighbour, stepPerson, type Ground, type Person } from './folk';

const DT = 1 / 60;
const roof = (left: number, right: number, top: number, bottom = top + 300): Ground => ({
  left,
  right,
  top,
  bottom,
});
const walk = (person: Person, grounds: Ground[], seconds: number) => {
  for (let t = 0; t < seconds; t += DT) {
    if (person.mood === 'idle') Object.assign(person, { mood: 'walk', left: 99 });
    stepPerson(person, grounds, DT, () => 0.3);
  }
};

test('people walk up stairs, one roof after another', () => {
  const stairs = [roof(0, 200, 500, 700), roof(220, 420, 430, 700), roof(440, 640, 360, 700)];
  const person = makePerson(0, stairs[0]!, 0.5);
  person.way = 1;
  const seen = new Set<number | undefined>();
  for (let i = 0; i < 30; i++) {
    walk(person, stairs, 1);
    seen.add(person.home);
  }
  expect(seen).toContain(2);
});

test('people jump to a roof at the same height and down to a lower one', () => {
  for (const drop of [0, 120]) {
    const row = [roof(0, 100, 300), roof(130, 400, 300 + drop)];
    const person = makePerson(0, row[0]!, 0.5);
    person.way = 1;
    walk(person, row, 5);
    expect(person.home, `drop ${drop}`).toBe(1);
  }
});

test('people turn around at an edge with nothing next to it', () => {
  const row = [roof(0, 100, 300), roof(500, 600, 300), roof(110, 210, 900)];
  expect(neighbour(row, 0, 1)).toBeUndefined();
  const person = makePerson(0, row[0]!, 0.5);
  walk(person, row, 30);
  expect(person.home).toBe(0);
});

test('someone who is dropped lands on the first roof below, dizzy after a long way', () => {
  const roofs = [roof(0, 900, 2000), roof(100, 300, 800)];
  const person = { ...makePerson(0, roofs[0]!, 0), x: 200, y: 700, home: undefined, mood: 'fall' as const };
  walk(person, roofs, 1);
  expect(person.home).toBe(1);
  const other = { ...person, x: 600, y: 300, home: undefined, vy: 0, mood: 'fall' as const };
  let hard = false;
  for (let i = 0; i < 300 && other.home === undefined; i++) hard = stepPerson(other, roofs, DT, () => 0.3);
  expect([other.home, other.mood, hard]).toEqual([0, 'dizzy', true]);
});

test('someone whose card disappears falls instead of floating', () => {
  const street = roof(0, 900, 1000);
  const person = makePerson(5, roof(0, 100, 100), 0.5);
  walk(person, [street], 3);
  expect(person.home).toBe(0);
});
