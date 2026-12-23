import { reduceMotion } from '../lib/motion';

const COVER_MS = 250; // The curtain needs 220 ms to cover the screen.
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

  return new Promise((done) => {
    let progress = 0;
    const timer = window.setInterval(() => {
      progress = Math.min(100, progress + Math.random() * 18 + 6);
      if (fill) fill.style.width = `${progress}%`;
      if (counter) counter.textContent = `${String(Math.floor(progress)).padStart(3, '0')}%`;
      if (progress < 100) return;
      window.clearInterval(timer);
      window.setTimeout(() => {
        preloader.classList.add('booted');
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
      const target = document.querySelector(link.hash);
      if (!target) return;
      event.preventDefault();
      history.pushState(null, '', link.hash);
      target.scrollIntoView();
      return;
    }

    event.preventDefault();
    // Snap the curtain below the screen first, so it always fills from the bottom up.
    curtain.classList.remove('is-leaving');
    curtain.style.transition = 'none';
    curtain.style.transform = 'translateY(100%)';
    void curtain.offsetHeight;
    curtain.style.transition = '';
    curtain.style.transform = '';
    curtain.classList.add('is-covering');
    window.setTimeout(() => location.assign(link.href), COVER_MS);
  });

  // Coming back with the browser's Back button can restore a half-covered page.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    curtain.classList.remove('is-covering');
    curtain.classList.add('is-leaving');
  });
}
