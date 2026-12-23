import { reduceMotion } from '../lib/motion';
import { play } from './sound';

const REST = 4200; // Long enough to read a step.
const BALL = 34;

/** A ball that jumps from step to step and waits on each one, so the eye follows and reads along. */
export function initClimb() {
  const list = document.querySelector<HTMLElement>('#climb');
  if (!list || reduceMotion) return;
  const steps = [...list.querySelectorAll<HTMLElement>('.step')];
  const ball = document.createElement('div');
  ball.id = 'climb-ball';
  ball.ariaHidden = 'true';
  ball.innerHTML =
    '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="#ff2a2a" stroke="#000" stroke-width="3"/><path d="M3 13a15 15 0 0 1 28 0M3 21a15 15 0 0 0 28 0" fill="none" stroke="#000" stroke-width="3"/><path d="M11 14h4v6h-4zM20 14h4v6h-4z" fill="#fffdf5"/></svg>';
  list.append(ball);

  let at = -1;
  let timer = 0;
  let visible = false;
  const spot = (i: number) => {
    const step = steps[i]!;
    return { x: step.offsetLeft + step.offsetWidth - BALL - 26, y: step.offsetTop - BALL };
  };

  function hop(to: number) {
    clearTimeout(timer);
    const from = at < 0 ? { x: spot(0).x - 160, y: spot(0).y - 260 } : spot(at);
    const goal = spot(to);
    const high = Math.min(from.y, goal.y) - (at < 0 ? 0 : 70);
    // Up to the highest point, then down. A real throw is a little longer on the way down.
    const rise = Math.sqrt(Math.max(1, from.y - high));
    const fall = Math.sqrt(Math.max(1, goal.y - high));
    const top = rise / (rise + fall);
    const frames = Array.from({ length: 17 }, (_, i) => {
      const t = i / 16;
      const y =
        t < top
          ? high + (from.y - high) * (1 - t / top) ** 2
          : high + (goal.y - high) * ((t - top) / (1 - top)) ** 2;
      return {
        transform: `translate(${from.x + (goal.x - from.x) * t}px, ${y}px) rotate(${t * (goal.x < from.x ? -360 : 360)}deg)`,
      };
    });
    ball.style.transform = `translate(${goal.x}px, ${goal.y}px)`;
    at = to;
    const flight = ball.animate(frames, { duration: Math.max(420, (rise + fall) * 24) });
    flight.onfinish = () => {
      if (at !== to) return;
      play('ball', 0, 0.4);
      steps.forEach((step, i) => step.classList.toggle('is-read', i === to));
      ball.firstElementChild!.animate(
        [
          { scale: '1.35 0.6' },
          { scale: '0.86 1.16', offset: 0.4 },
          { scale: '1.06 0.94', offset: 0.7 },
          { scale: '1' },
        ],
        { duration: 460 },
      );
      if (visible) timer = window.setTimeout(() => hop((to + 1) % steps.length), REST);
    };
  }

  // A visitor who points at a step wants to read that one.
  steps.forEach((step, i) => {
    step.addEventListener('pointerenter', () => i !== at && hop(i));
    step.addEventListener('click', () => i !== at && hop(i));
  });
  new IntersectionObserver(
    ([entry]) => {
      visible = entry?.isIntersecting ?? false;
      clearTimeout(timer);
      if (visible) timer = window.setTimeout(() => hop((at + 1) % steps.length), at < 0 ? 900 : REST);
    },
    { threshold: 0.25 },
  ).observe(list);
  new ResizeObserver(() => {
    if (at >= 0) ball.style.transform = `translate(${spot(at).x}px, ${spot(at).y}px)`;
  }).observe(list);
}
