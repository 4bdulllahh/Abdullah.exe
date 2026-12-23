/** A roof, a card or a street that little people can stand on. All numbers are pixels on the page. */
export interface Ground {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export type Mood =
  'idle' | 'walk' | 'work' | 'sit' | 'sleep' | 'wave' | 'talk' | 'climb' | 'fall' | 'held' | 'dizzy';

export interface Person {
  /** The feet. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The place they stand on. Undefined in the air. */
  home: number | undefined;
  mood: Mood;
  /** Seconds left in this mood. */
  left: number;
  way: 1 | -1;
  /** Where a climb ends. */
  goal: number | undefined;
}

export const HALF = 15;
const PACE = 26;
const CLIMB = 42;
const GRAVITY = 1500;
/** How far away the next roof may be for a jump or a climb. */
const REACH = 64;

export const makePerson = (home: number, ground: Ground, share: number): Person => ({
  x: ground.left + HALF + (ground.right - ground.left - HALF * 2) * share,
  y: ground.top,
  vx: 0,
  vy: 0,
  home,
  mood: 'idle',
  left: share * 2,
  way: share < 0.5 ? 1 : -1,
  goal: undefined,
});

/** The next roof past the edge someone walks towards. */
export function neighbour(grounds: Ground[], home: number, way: 1 | -1): number | undefined {
  const here = grounds[home]!;
  let best: number | undefined;
  let nearest = REACH;
  grounds.forEach((there, i) => {
    if (i === home) return;
    const gap = way > 0 ? there.left - here.right : here.left - there.right;
    // Its wall has to be next to this roof. Something far above or below is another street.
    const beside = there.top < here.bottom && there.bottom > here.top - 4;
    if (gap < -4 || gap >= nearest || !beside) return;
    nearest = gap;
    best = i;
  });
  return best;
}

/** What someone does next. `dark` makes them sleepy. */
export function nextMood(luck: number, dark: boolean): [Mood, number] {
  const sleepy = dark ? 0.22 : 0.04;
  if (luck < sleepy) return ['sleep', 9];
  if (luck < 0.55) return ['walk', 3 + luck * 9];
  if (luck < 0.8) return ['work', 4 + luck * 2];
  if (luck < 0.92) return ['sit', 6];
  return ['idle', 1.5];
}

function land(person: Person, home: number, ground: Ground) {
  const hard = person.vy > 750;
  Object.assign(person, { home, y: ground.top, vx: 0, vy: 0, goal: undefined });
  person.mood = hard ? 'dizzy' : 'idle';
  person.left = hard ? 2.2 : 0.4;
}

/** Moves one person a little further. Returns true when they landed hard. */
export function stepPerson(person: Person, grounds: Ground[], dt: number, luck: () => number, dark = false) {
  if (person.mood === 'held') return false;

  if (person.mood === 'climb') {
    const wall = grounds[person.goal ?? -1];
    if (!wall) {
      person.mood = 'fall';
      return false;
    }
    person.x = person.way > 0 ? wall.left - HALF * 0.6 : wall.right + HALF * 0.6;
    person.y -= CLIMB * dt;
    if (person.y > wall.top) return false;
    person.x = person.way > 0 ? wall.left + HALF : wall.right - HALF;
    land(person, person.goal!, wall);
    Object.assign(person, { mood: 'walk', left: 4 });
    return false;
  }

  const ground = person.home === undefined ? undefined : grounds[person.home];
  if (!ground) {
    person.mood = 'fall';
    person.home = undefined;
    const before = person.y;
    person.vy = Math.min(1600, person.vy + GRAVITY * dt);
    person.x += person.vx * dt;
    person.y += person.vy * dt;
    // The highest roof that the feet went through in this step.
    let found = -1;
    grounds.forEach((g, i) => {
      const over = person.x > g.left - 4 && person.x < g.right + 4;
      if (over && before <= g.top + 1 && person.y >= g.top && (found < 0 || g.top < grounds[found]!.top))
        found = i;
    });
    if (found < 0) return false;
    const hard = person.vy > 750;
    land(person, found, grounds[found]!);
    return hard;
  }

  person.y = ground.top;
  person.left -= dt;
  if (person.mood === 'walk') {
    person.x += PACE * person.way * dt;
    const edge = person.way > 0 ? person.x > ground.right - HALF : person.x < ground.left + HALF;
    if (edge) {
      const next = neighbour(grounds, person.home!, person.way);
      const there = next === undefined ? undefined : grounds[next]!;
      if (!there) person.way = person.way > 0 ? -1 : 1;
      else if (there.top < ground.top - 12)
        Object.assign(person, { mood: 'climb', goal: next, home: undefined });
      else {
        // A hop that ends a step onto the next roof.
        const gap = person.way > 0 ? there.left + HALF - person.x : person.x - there.right + HALF;
        const air = 0.42 + Math.sqrt((2 * Math.max(0, there.top - ground.top)) / GRAVITY);
        Object.assign(person, {
          home: undefined,
          mood: 'fall',
          vy: -GRAVITY * 0.21,
          vx: (person.way * gap) / air,
        });
        person.y -= 2;
      }
      return false;
    }
  }
  person.x = Math.max(ground.left + 4, Math.min(ground.right - 4, person.x));
  if (person.left > 0) return false;
  [person.mood, person.left] = nextMood(luck(), dark);
  // With a higher roof ahead they keep going, so stairs get climbed to the end.
  const next = neighbour(grounds, person.home!, person.way);
  const climbs = next !== undefined && grounds[next]!.top < ground.top - 12;
  if (person.mood === 'walk' && !climbs && luck() < 0.4) person.way = person.way > 0 ? -1 : 1;
  return false;
}
