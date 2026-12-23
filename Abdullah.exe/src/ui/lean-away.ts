import { reduceMotion } from '../lib/motion';

const REACH = 130; // Pixels from the edge of a block where it starts to lean.
const PUSH = 14;

/** Blocks shy away as the mouse comes near, then settle when it lands on them. */
export function initLeanAway() {
  if (reduceMotion || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const blocks = [...document.querySelectorAll<HTMLElement>('.press, .lean')].map((el) => ({
    el,
    x: 0,
    y: 0,
  }));
  const mouse = { x: -9999, y: -9999 };
  let running = false;

  function frame() {
    running = false;
    for (const block of blocks) {
      const box = block.el.getBoundingClientRect();
      if (!box.width || box.bottom < -REACH || box.top > innerHeight + REACH) continue;
      const left = box.left - block.x;
      const top = box.top - block.y;
      const gapX = Math.max(left - mouse.x, 0, mouse.x - left - box.width);
      const gapY = Math.max(top - mouse.y, 0, mouse.y - top - box.height);
      const gap = Math.hypot(gapX, gapY);
      let goalX = 0;
      let goalY = 0;
      if (gap > 0 && gap < REACH) {
        const awayX = left + box.width / 2 - mouse.x;
        const awayY = top + box.height / 2 - mouse.y;
        const force = (PUSH * (1 - gap / REACH) ** 1.5) / (Math.hypot(awayX, awayY) || 1);
        goalX = awayX * force;
        goalY = awayY * force;
      }
      block.x += (goalX - block.x) * 0.2;
      block.y += (goalY - block.y) * 0.2;
      if (Math.abs(goalX - block.x) + Math.abs(goalY - block.y) > 0.05) running = true;
      else [block.x, block.y] = [goalX, goalY];
      block.el.style.transform = block.x || block.y ? `translate(${block.x}px, ${block.y}px)` : '';
    }
    if (running) requestAnimationFrame(frame);
  }
  function wake() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    wake();
  });
  document.addEventListener('scroll', wake, { passive: true });
}
