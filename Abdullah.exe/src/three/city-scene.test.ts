import { expect, test } from 'vitest';
import { bricks } from './city-scene';

/** Pairs of blocks with a side in exactly the same place. The two colours flicker through each other there. */
function flickering() {
  const list = bricks().filter((b) => !b.tilt && Math.abs(Math.sin((b.turn ?? 0) * 2)) < 0.001);
  const boxes = list.map((b) => {
    const [w, d] = Math.abs(Math.sin(b.turn ?? 0)) > 0.5 ? [b.d, b.w] : [b.w, b.d];
    return {
      color: b.color,
      low: [b.x - w / 2, b.y - b.h / 2, b.z - d / 2],
      high: [b.x + w / 2, b.y + b.h / 2, b.z + d / 2],
    };
  });
  const found: string[] = [];
  boxes.forEach((a, i) => {
    for (const b of boxes.slice(i + 1)) {
      if (a.color === b.color) continue;
      const shared = [0, 1, 2].map((n) => Math.min(a.high[n]!, b.high[n]!) - Math.max(a.low[n]!, b.low[n]!));
      if (shared.some((s) => s < -0.02)) continue;
      for (const axis of [0, 1, 2]) {
        if (shared.some((s, n) => n !== axis && s < 0.05)) continue;
        const far = Math.abs(a.high[axis]! - b.high[axis]!) < 0.015;
        const near = axis !== 1 && Math.abs(a.low[axis]! - b.low[axis]!) < 0.015;
        if (!far && !near) continue;
        const at = [0, 1, 2].map(
          (n) => Math.round((Math.max(a.low[n]!, b.low[n]!) + shared[n]! / 2) * 10) / 10,
        );
        found.push(`${'xyz'[axis]} ${a.color} ${b.color} at ${at.join(' ')}`);
      }
    }
  });
  return found;
}

test('no two blocks of the city flicker through each other', () => {
  expect(flickering()).toEqual([]);
});
