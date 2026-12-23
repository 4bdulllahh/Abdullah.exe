import { expect, test } from 'vitest';
import { STATIONS, notesAt, stepTime } from './stations';

test.each(STATIONS)('$name only plays real notes, in order, on every bar', (station) => {
  for (let step = 0; step < 16 * 16; step++) {
    for (const { part, pitch } of notesAt(station, step)) {
      if (['kick', 'snare', 'hat'].includes(part)) continue;
      expect(pitch).toBeGreaterThan(24);
      expect(pitch).toBeLessThan(96);
    }
    expect(stepTime(station, step + 1)).toBeGreaterThan(stepTime(station, step));
  }
  expect(notesAt(station, 0).length).toBeGreaterThan(3);
});
