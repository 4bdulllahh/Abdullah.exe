import { reduceMotion } from '../lib/motion';

const MAX_TILT = 7; // Degrees.

/** Leans `.tilt` cards towards the mouse. Touch screens keep them flat. */
export function initTilt() {
  if (reduceMotion || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  for (const card of document.querySelectorAll<HTMLElement>('.tilt')) {
    let box = card.getBoundingClientRect();
    card.addEventListener('pointerenter', () => {
      box = card.getBoundingClientRect(); // Measured flat, before the lean changes it.
      card.classList.add('is-tilting');
    });
    card.addEventListener('pointermove', (event) => {
      const x = ((event.clientX - box.left) / box.width) * 2 - 1;
      const y = ((event.clientY - box.top) / box.height) * 2 - 1;
      card.style.setProperty('--ry', `${x * MAX_TILT}deg`);
      card.style.setProperty('--rx', `${-y * MAX_TILT}deg`);
      card.style.setProperty('--lx', String(-x));
      card.style.setProperty('--ly', String(0.6 - y * 0.4));
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('is-tilting');
      for (const name of ['--rx', '--ry', '--lx', '--ly']) card.style.removeProperty(name);
    });
  }
}
