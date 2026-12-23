import { reduceMotion } from '../lib/motion';

/** Calls `show` once for each element, the first time it scrolls into view. */
function onceVisible(selector: string, threshold: number, show: (el: HTMLElement) => void) {
  const elements = document.querySelectorAll<HTMLElement>(selector);
  if (reduceMotion) {
    elements.forEach(show);
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        show(target as HTMLElement);
        observer.unobserve(target);
      }
    },
    { threshold },
  );
  elements.forEach((el) => observer.observe(el));
}

export function initReveal() {
  onceVisible('.reveal', 0.1, (el) => el.classList.add('active'));
  onceVisible('.skill-bar-fill', 0.4, (el) => (el.style.width = `${el.dataset.level ?? 0}%`));
}

export function initProgressBar() {
  const bar = document.getElementById('progressBar');
  if (!bar) return;
  const update = () => {
    const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
    const height = scrollHeight - clientHeight;
    bar.style.width = `${height > 0 ? (scrollTop / height) * 100 : 0}%`;
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
}

export function initMobileMenu() {
  const toggle = document.getElementById('menu-toggle');
  const menu = document.getElementById('mobile-menu');
  if (!toggle || !menu) return;
  const set = (open: boolean) => {
    menu.classList.toggle('is-open', open);
    menu.inert = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('i')?.setAttribute('class', `${open ? 'ri-close-line' : 'ri-menu-line'} text-2xl`);
  };
  set(false);
  toggle.addEventListener('click', () => set(!menu.classList.contains('is-open')));
  menu.addEventListener('click', () => set(false));
}

export function initProjectFilter() {
  const chips = document.querySelectorAll<HTMLElement>('.filter-chip');
  const cards = document.querySelectorAll<HTMLElement>('[data-stack]');
  const status = document.getElementById('filter-status');
  const root = document.documentElement;
  let latest: ViewTransition | undefined;

  // The long stories of the main six start folded on phones.
  if (window.matchMedia('(max-width: 767px)').matches) {
    document.querySelectorAll<HTMLDetailsElement>('.story[open]').forEach((story) => (story.open = false));
  }

  function apply(want: string) {
    let count = 0;
    for (const card of cards) {
      const show = want === 'all' || (card.dataset.stack ?? '').split(' ').includes(want);
      card.hidden = !show;
      if (!show) continue;
      count++;
      card.classList.add('active');
    }
    for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.dataset.filter === want));
    if (status) status.textContent = `${count} projects shown`;
  }

  chips.forEach((chip) =>
    chip.addEventListener('click', () => {
      const want = chip.dataset.filter ?? 'all';
      if (reduceMotion || !document.startViewTransition) {
        apply(want);
        return;
      }
      // Only while filtering, so the cards stay part of the page when the theme wipes across it.
      root.classList.add('is-filtering');
      const change = document.startViewTransition(() => apply(want));
      latest = change;
      void change.finished.finally(() => {
        if (latest === change) root.classList.remove('is-filtering');
      });
    }),
  );
}
