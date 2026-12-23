import { expect, test } from 'vitest';
import { noteFrequency } from './notes';

test('notes climb for two octaves, then start again', () => {
  const notes = Array.from({ length: 10 }, (_, i) => noteFrequency(i));
  expect(notes).toEqual([...notes].sort((a, b) => a - b));
  expect(noteFrequency(5)).toBeCloseTo(noteFrequency(0) * 2);
  expect(noteFrequency(10)).toBe(noteFrequency(0));
});
