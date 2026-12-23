import { reduceMotion } from '../lib/motion';
import { play } from './sound';

const root = document.documentElement;

/** Light and dark switch. boot.js applies the saved choice before the first paint. */
export function initTheme() {
  const button = document.querySelector<HTMLElement>('[data-theme-toggle]');
  if (!button) return;

  const show = () => button.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
  const flip = () => {
    const dark = root.dataset.theme !== 'dark';
    if (dark) root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light');
    } catch (error) {
      console.warn('The theme could not be saved:', error);
    }
    show();
  };

  show();
  button.addEventListener('click', () => {
    play('wipe');
    if (reduceMotion || !document.startViewTransition) return flip();
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = Math.max(x, y, innerWidth - x, innerHeight - y);
    const square = (r: number) =>
      `polygon(${x - r}px ${y - r}px, ${x + r}px ${y - r}px, ${x + r}px ${y + r}px, ${x - r}px ${y + r}px)`;
    void document.startViewTransition(flip).ready.then(() =>
      root.animate(
        { clipPath: [square(0), square(reach)] },
        {
          duration: 550,
          easing: 'cubic-bezier(0.76, 0, 0.24, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      ),
    );
  });
}
