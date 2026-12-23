export interface Bubble {
  /** Which branch it hangs on. */
  branch: number;
  /** The first bubble of a branch carries its name. */
  hub: boolean;
  /** Its size next to the others, around 1. */
  size: number;
  x: number;
  y: number;
  r: number;
}
export interface Tree {
  bubbles: Bubble[];
  ground: number;
  trunk: { x: number; top: number; width: number };
}

/** Where every branch wants to be, as a share of the crown. The big ones carry the middle. */
const WIDE = [[0.27, 0.34], [0.73, 0.34], [0.5, 0.16], [0.07, 0.64], [0.93, 0.64], [0.35, 0.9], [0.67, 0.92]] as const; // prettier-ignore
const TALL = [[0.3, 0.26], [0.7, 0.5], [0.72, 0.17], [0.24, 0.5], [0.74, 0.76], [0.3, 0.93], [0.26, 0.72]] as const; // prettier-ignore

/** Packs bubbles into the crown of a tree. The same input always grows the same tree. */
export function growTree(counts: number[], sizes: number[], width: number, height: number): Tree {
  const tall = height > width;
  const spots = tall ? TALL : WIDE;
  const crown = { x: width * 0.02, y: height * 0.02, w: width * 0.96, h: height * (tall ? 0.84 : 0.8) };
  const unit = Math.sqrt(
    (crown.w * crown.h * (tall ? 0.5 : 0.44)) /
      (counts.reduce((a, b) => a + b, 0) + counts.length * 2) /
      Math.PI,
  );
  const bubbles: Bubble[] = [];
  let next = 0;
  counts.forEach((count, branch) => {
    const [sx, sy] = spots[branch % spots.length]!;
    const x = crown.x + crown.w * sx;
    const y = crown.y + crown.h * sy;
    bubbles.push({ branch, hub: true, size: 1.45, x, y, r: unit * 1.45 });
    for (let i = 0; i < count; i++) {
      // A sunflower: every next one a golden turn further.
      const angle = i * 2.4 + branch;
      const far = unit * 2 * Math.sqrt(i + 1.5);
      const size = sizes[next++] ?? 1;
      bubbles.push({
        branch,
        hub: false,
        size,
        x: x + Math.cos(angle) * far,
        y: y + Math.sin(angle) * far,
        r: unit * size,
      });
    }
  });
  const hubs = bubbles.filter((b) => b.hub).map((b) => ({ ...b }));
  for (let round = 0; round < 420; round++) {
    const pull = 0.02 * (1 - round / 420);
    for (const b of bubbles) {
      const hub = hubs[b.branch]!;
      b.x += (hub.x - b.x) * (b.hub ? 0.1 : pull);
      b.y += (hub.y - b.y) * (b.hub ? 0.1 : pull);
    }
    for (let i = 0; i < bubbles.length; i++) {
      for (let j = i + 1; j < bubbles.length; j++) {
        const [a, b] = [bubbles[i]!, bubbles[j]!];
        const [dx, dy] = [b.x - a.x || 0.01, b.y - a.y];
        const gap = a.r + b.r + unit * (a.branch === b.branch ? 0.14 : 0.42);
        const far = Math.hypot(dx, dy);
        if (far >= gap) continue;
        const push = (gap - far) / far / 2;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
    for (const b of bubbles) {
      b.x = Math.max(crown.x + b.r, Math.min(crown.x + crown.w - b.r, b.x));
      b.y = Math.max(crown.y + b.r, Math.min(crown.y + crown.h - b.r, b.y));
    }
  }
  return {
    bubbles,
    ground: height,
    trunk: { x: width / 2, top: crown.y + crown.h * (tall ? 0.6 : 0.55), width: Math.min(90, width * 0.07) },
  };
}
