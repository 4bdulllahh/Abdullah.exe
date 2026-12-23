import { reduceMotion } from '../lib/motion';
import { pauseScroll, scrollToElement } from './scroll';

const COVER_MS = 600; // The last slab lands after 580 ms.
const BOOT_LINES = ['Stacking blocks', 'Painting it loud', 'Hiding a secret', 'Ready'];
const root = document.documentElement;
const pagePath = (path: string) => path.replace(/\/index\.html$/, '/');

/** Plays the loading screen when boot.js asked for it. Resolves to true if it played. */
export function playBoot(): Promise<boolean> {
  const preloader = document.getElementById('preloader');
  if (!preloader || reduceMotion || !root.classList.contains('boot-active')) {
    root.classList.remove('boot-active');
    return Promise.resolve(false);
  }
  const fill = document.getElementById('boot-bar-fill');
  const counter = document.getElementById('boot-counter');
  const line = document.getElementById('boot-line');
  pauseScroll(true);

  return new Promise((done) => {
    let progress = 0;
    const timer = window.setInterval(() => {
      progress = Math.min(100, progress + Math.random() * 18 + 6);
      if (fill) fill.style.width = `${progress}%`;
      if (counter) counter.textContent = `${String(Math.floor(progress)).padStart(3, '0')}%`;
      if (line) line.textContent = BOOT_LINES[Math.floor(progress / 34)] ?? '';
      if (progress < 100) return;
      if (line) line.textContent = BOOT_LINES.at(-1) ?? '';
      window.clearInterval(timer);
      window.setTimeout(() => {
        preloader.classList.add('booted');
        pauseScroll(false);
        window.setTimeout(() => {
          root.classList.remove('boot-active');
          preloader.remove();
        }, 900);
        done(true);
      }, 420);
    }, 160);
  });
}

/** Sweeps a curtain over the screen when moving between pages. */
export function initPageTransitions(skipArrival: boolean) {
  const curtain = document.getElementById('page-transition');
  if (!curtain || reduceMotion) return;

  if (!skipArrival && root.classList.contains('transition-page')) {
    // Two frames, so the browser paints the covered state first.
    requestAnimationFrame(() => requestAnimationFrame(() => curtain.classList.add('is-leaving')));
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    if (link.origin !== location.origin) return;
    if (link.hash && pagePath(link.pathname) === pagePath(location.pathname)) {
      const target = document.querySelector<HTMLElement>(link.hash);
      if (!target) return;
      event.preventDefault();
      history.pushState(null, '', link.hash);
      scrollToElement(target);
      target.focus({ preventScroll: true });
      return;
    }

    event.preventDefault();
    // Put the slabs back below the screen without animating, so they always rise.
    root.classList.remove('transition-page');
    curtain.classList.remove('is-leaving');
    const slabs = [...curtain.querySelectorAll('i')];
    for (const slab of slabs) slab.style.transition = 'none';
    void curtain.offsetHeight;
    for (const slab of slabs) slab.style.transition = '';
    curtain.classList.add('is-covering');
    window.setTimeout(() => location.assign(link.href), COVER_MS);
  });

  // Coming back with the browser's Back button can restore a half-covered page.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    root.classList.add('transition-page');
    curtain.classList.remove('is-covering');
    curtain.classList.add('is-leaving');
  });
}
