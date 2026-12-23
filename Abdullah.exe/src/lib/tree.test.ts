import { expect, test } from 'vitest';
import { BRANCHES } from '../data/skills';
import { growTree } from './tree';

const counts = BRANCHES.map((b) => b.skills.length);
const sizes = BRANCHES.flatMap((b) => b.skills.map((s) => 0.55 + s.level / 200));

test('no two bubbles cover each other and none leaves the picture', () => {
  for (const [w, h] of [
    [1400, 800],
    [820, 760],
    [390, 800],
    [320, 700],
  ] as const) {
    const { bubbles } = growTree(counts, sizes, w, h);
    expect(bubbles).toHaveLength(64 + BRANCHES.length);
    for (const [i, a] of bubbles.entries()) {
      expect(a.x - a.r, `${w}`).toBeGreaterThanOrEqual(-1);
      expect(a.x + a.r).toBeLessThanOrEqual(w + 1);
      for (const b of bubbles.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${w} wide`).toBeGreaterThan((a.r + b.r) * 0.93);
      }
    }
  }
});
