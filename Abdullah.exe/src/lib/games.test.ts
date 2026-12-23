import { expect, test } from 'vitest';
import { CITY, PLACES } from '../data/city';
import { surfaceAt } from '../data/world';
import { hitProp, makeCar, stepCar, stepProps, type Input } from './car';
import {
  ALLEY, GAMES, PITCH, countFallen, guideBall, makeBall, makeBowlingBall, makeCombo, makePins, makeRivals, medalFor, nextStop, readBest,
  stepCombo, stepRival, tripTime, whereIs, type Moves,
} from './games'; // prettier-ignore

const STEP = 1 / 120;
const go: Input = { throttle: 1, steer: 0, boost: false, jump: false };

test('medals and saved scores', () => {
  const bowling = GAMES.find((g) => g.id === 'bowling')!;
  expect([0, 12, 20, 30].map((n) => medalFor(bowling, n))).toEqual([undefined, 'bronze', 'silver', 'gold']);
  expect(readBest('{"bowling":14,"smash":"x","hack":9,"stunt":-4}')).toEqual({ bowling: 14 });
  for (const bad of [null, 'nonsense', '[]', 'null', '7']) expect(readBest(bad)).toEqual({});
});

test('different tricks multiply, a crash takes everything', () => {
  const quiet: Moves = { drifting: false, speed: 20, air: 0, crashed: false };
  const combo = makeCombo();
  stepCombo(combo, { ...quiet, trick: 'BACK FLIP' }, STEP);
  stepCombo(combo, { ...quiet, trick: 'LOOP' }, STEP);
  let banked: number | undefined;
  for (let i = 0; i < 300 && banked === undefined; i++) banked = stepCombo(combo, quiet, STEP);
  expect(banked).toBe(3000);
  stepCombo(combo, { ...quiet, trick: 'LOOP' }, STEP);
  expect(stepCombo(combo, { ...quiet, crashed: true }, STEP)).toBe(0);
  expect(combo.tricks).toHaveLength(0);
});

test('letters always go somewhere else, with enough time to get there', () => {
  let at = PLACES[0]!;
  for (let done = 0; done < 200; done++) {
    const next = nextStop(PLACES, at, done, ((done * 37) % 100) / 100);
    expect(next.id).not.toBe(at.id);
    const needed = (Math.abs(next.x - at.x) + Math.abs(next.z - at.z)) / 24;
    expect(tripTime(at, next, done)).toBeGreaterThan(needed);
    at = next;
  }
});

test('a straight hit knocks over most pins, and they count only when moved', () => {
  const pins = makePins();
  expect(countFallen(pins)).toBe(0);
  const ball = makeBowlingBall();
  const car = makeCar(ALLEY.x, 152, 0);
  for (let i = 0; i < 120 * 8; i++) {
    stepCar(car, car.z < ALLEY.ball ? go : { ...go, throttle: -1 }, CITY, STEP);
    if (car.z > ALLEY.line - 2) Object.assign(car, { z: ALLEY.line - 2, vz: 0 });
    stepProps([ball, ...pins], car, CITY, STEP);
    ball.vy = Math.min(ball.vy, 0);
  }
  expect(countFallen(pins)).toBeGreaterThan(5);
});

test('the pitch is flat, and the rivals can score when nobody stops them', () => {
  expect(surfaceAt(PITCH.x, PITCH.z)).toBe('pitch');
  const ball = makeBall(PITCH.x, PITCH.z);
  const rivals = makeRivals();
  let result: string | undefined;
  let seconds = 0;
  for (; seconds < 60 && !result; seconds += STEP) {
    stepProps([ball], makeCar(0, 0, 0), CITY, STEP);
    for (const rival of rivals) {
      stepRival(rival, ball, CITY, STEP);
      hitProp(ball, rival.car);
    }
    guideBall(ball, STEP);
    result = whereIs(ball);
  }
  expect(result).toBe('theirs');
  for (const { car } of rivals) expect(Math.abs(car.x - PITCH.x)).toBeLessThan(PITCH.w + 8);
});
