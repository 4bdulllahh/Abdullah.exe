import { reduceMotion } from '../lib/motion';

const SIZE = 20;
const SNAP_PADDING = 7;
const SNAP = '.press, .filter-chip, .folk, nav a, footer a';

/**
 * A hard-edged block that follows the mouse. It stretches with speed, frames small buttons,
 * turns into a bar over text fields, and shows a word over anything with data-cursor="OPEN".
 */
export function initCursor() {
  const found = document.getElementById('cursor');
  const label = found?.querySelector('span');
  if (!found || !label || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const cursor = found;

  const mouse = { x: 0, y: 0 };
  const now = { x: 0, y: 0, w: SIZE, h: SIZE };
  let target: Element | null = null;
  let snapped: Element | null = null;
  let word = '';
  let down = false;
  let running = false;

  function frame() {
    // Read every frame, because the 3D headline changes its word while the mouse is over it.
    word = snapped ? '' : (target?.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? '');
    if (label!.textContent !== word) label!.textContent = word;
    let goal = { x: mouse.x, y: mouse.y, w: SIZE, h: SIZE };
    if (snapped?.isConnected) {
      const box = snapped.getBoundingClientRect();
      goal = {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        w: box.width + SNAP_PADDING * 2,
        h: box.height + SNAP_PADDING * 2,
      };
    } else if (word) {
      goal.w = word.length * 11 + 28;
      goal.h = 36;
    } else if (target?.matches('input, textarea')) {
      goal.w = 5;
      goal.h = 30;
    }
    if (down) {
      goal.w *= 0.85;
      goal.h *= 0.85;
    }

    const ease = reduceMotion ? 1 : 0.28;
    const dx = goal.x - now.x;
    const dy = goal.y - now.y;
    now.x += dx * ease;
    now.y += dy * ease;
    now.w += (goal.w - now.w) * ease;
    now.h += (goal.h - now.h) * ease;

    // Only the plain block stretches: a stretched frame or word would look broken.
    const speed = snapped || word || reduceMotion ? 0 : Math.min(Math.hypot(dx, dy) / 90, 1);
    const angle = speed ? Math.atan2(dy, dx) : 0;
    cursor.style.width = `${now.w}px`;
    cursor.style.height = `${now.h}px`;
    cursor.style.transform = `translate(${now.x - now.w / 2}px, ${now.y - now.h / 2}px) rotate(${angle}rad) scale(${1 + speed * 1.6}, ${1 - speed * 0.45})`;

    // Stop the loop when everything has settled. A framed button can still move, so keep going then.
    const settled = Math.abs(dx) + Math.abs(dy) + Math.abs(goal.w - now.w) + Math.abs(goal.h - now.h) < 0.1;
    running = !settled || snapped !== null;
    if (running) requestAnimationFrame(frame);
  }
  function wake() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  function look(element: Element | null) {
    target = element;
    const snap = element?.closest(SNAP) ?? null;
    snapped = snap && snap.clientWidth < 420 && snap.clientHeight < 110 ? snap : null;
    cursor.classList.toggle('is-frame', snapped !== null);
    wake();
  }

  /** An open dialog is drawn over everything else, so the cursor has to move into it. */
  function follow() {
    const home = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body;
    if (cursor.parentElement !== home) home.append(cursor);
  }
  document.addEventListener('close', follow, true);

  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    follow();
    if (!cursor.classList.contains('is-on')) {
      now.x = event.clientX;
      now.y = event.clientY;
      cursor.classList.add('is-on');
      document.documentElement.classList.add('has-cursor');
    }
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    wake();
  });
  document.addEventListener('pointerover', (event) =>
    look(event.target instanceof Element ? event.target : null),
  );
  document.addEventListener('pointerdown', () => ((down = true), wake()));
  document.addEventListener('pointerup', () => ((down = false), wake()));
  document.documentElement.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
}
