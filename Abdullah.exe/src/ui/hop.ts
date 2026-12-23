import { reduceMotion } from '../lib/motion';

const NEON = ['#fbff48', '#ff70a6', '#33ff57', '#3b82f6', '#ff9f1c', '#a855f7', '#ff2a2a'];

/** Makes the letters of the big page titles jump in neon when the mouse or a finger touches them. */
export function initHop() {
  if (reduceMotion) return;
  for (const title of document.querySelectorAll<HTMLElement>('h1[data-hop]')) {
    title.setAttribute('aria-label', title.innerText.replace(/\s+/g, ' ').trim());
    const texts: Text[] = [];
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) texts.push(walker.currentNode as Text);

    let index = 0;
    for (const text of texts) {
      const letters = [...text.data.replace(/\s+/g, ' ')].map((char) => {
        if (char === ' ') return char;
        const letter = document.createElement('span');
        letter.className = 'hop';
        letter.ariaHidden = 'true';
        letter.textContent = char;
        const color = NEON[index % NEON.length]!;
        const lean = index % 2 ? 14 : -14;
        letter.style.setProperty('--i', String(index++));
        letter.addEventListener('pointerenter', () =>
          letter.animate(
            [
              { translate: '0 0', rotate: '0deg' },
              { translate: '0 -24%', rotate: `${lean}deg`, color, offset: 0.35 },
              { translate: '0 6%', rotate: '0deg', color, offset: 0.75 },
              { translate: '0 0', rotate: '0deg' },
            ],
            { duration: 650, easing: 'cubic-bezier(0.3, 0.8, 0.5, 1)' },
          ),
        );
        return letter;
      });
      text.replaceWith(...letters);
    }
  }
}
