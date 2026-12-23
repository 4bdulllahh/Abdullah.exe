import Lenis from 'lenis';
import { reduceMotion } from '../lib/motion';

let lenis: Lenis | null = null;

/** Smooth scrolling for mouse wheels. Touch screens keep their own scrolling. */
export function initSmoothScroll() {
  const root = document.documentElement;
  if (reduceMotion) return;
  lenis = new Lenis({ autoRaf: true, lerp: 0.12 });
  // Fast scrolling skews the moving strips (see .marquee-container).
  lenis.on('scroll', ({ velocity }: Lenis) => {
    root.style.setProperty('--skew', `${Math.max(-14, Math.min(14, velocity * 0.25)).toFixed(2)}deg`);
  });
}

export function scrollToElement(target: HTMLElement) {
  if (lenis) lenis.scrollTo(target);
  else target.scrollIntoView();
}

export function pauseScroll(paused: boolean) {
  document.body.style.overflow = paused ? 'hidden' : '';
  if (paused) lenis?.stop();
  else lenis?.start();
}
