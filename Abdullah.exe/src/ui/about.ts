import { reduceMotion } from '../lib/motion';
import { answer } from '../lib/shell';
import { play } from './sound';

const find = <T extends Element>(selector: string) => document.querySelector<T>(selector);

/** Everything on the About page that answers back. */
export function initAbout() {
  stamps();
  belt();
  music();
  turret();
  shell();
  // Scenes only play while someone can see them.
  const watcher = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) target.classList.toggle('is-playing', isIntersecting);
  });
  for (const scene of document.querySelectorAll('.scene')) watcher.observe(scene);
}

/** The visitor can put a stamp on every belief they share. */
function stamps() {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('.stamp-button')];
  const total = find('#stamp-total');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const agreed = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(agreed));
      button.closest('.belief')?.classList.toggle('is-agreed', agreed);
      play(agreed ? 'land' : 'note');
      const n = buttons.filter((b) => b.getAttribute('aria-pressed') === 'true').length;
      if (total)
        total.textContent = n === buttons.length ? '4 OF 4. WE WOULD GET ALONG.' : `YOU AGREE WITH ${n} OF 4`;
      find('#stamp-link')?.toggleAttribute('hidden', n < buttons.length);
    });
  }
}

/** The conveyor belt: one idea passes four stations and leaves as a rocket. */
function belt() {
  const line = find<HTMLElement>('#belt');
  if (!line) return;
  const cards = [...document.querySelectorAll<HTMLElement>('[data-station]')];
  let at = 0;
  let timer = 0;
  let visible = false;
  function go(to: number) {
    at = to;
    line!.dataset.at = String(to);
    line!.style.setProperty('--at', String(to));
    cards.forEach((card, i) => card.classList.toggle('is-working', i === to));
    clearTimeout(timer);
    if (visible && !reduceMotion) timer = window.setTimeout(() => go((at + 1) % cards.length), 3400);
  }
  cards.forEach((card, i) => {
    for (const type of ['pointerenter', 'click']) card.addEventListener(type, () => i !== at && go(i));
  });
  // On phones the cards are a row: the belt brings the crate to the card in the middle.
  const row = cards[0]?.parentElement;
  row?.addEventListener(
    'scroll',
    () => {
      const middle = (card: HTMLElement) => {
        const { left, width } = card.getBoundingClientRect();
        return Math.abs(left + width / 2 - innerWidth / 2);
      };
      const nearest = cards.reduce((best, card, i) => (middle(card) < middle(cards[best]!) ? i : best), 0);
      if (nearest !== at) go(nearest);
    },
    { passive: true },
  );
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    go(at);
  }).observe(line);
}

/** Bars you can play like a piano. */
function music() {
  document.querySelectorAll<HTMLElement>('#music-bars > *').forEach((bar, i) =>
    bar.addEventListener('pointerenter', () => {
      play('note', i);
      if (!reduceMotion) bar.animate([{ scale: '1 1.5', backgroundColor: '#fff' }, { scale: '1' }], 420);
    }),
  );
}

/** The turret looks at the mouse, like the real one looks at a face. */
function turret() {
  const head = document.querySelector<SVGGElement>('#turret-head');
  const scene = head?.closest('svg');
  if (!head || !scene || reduceMotion) return;
  let frame = 0;
  const aim = (event: PointerEvent) => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      if (!scene.classList.contains('is-playing')) return;
      const box = scene.getBoundingClientRect();
      const angle = Math.atan2(
        event.clientY - (box.top + box.height * 0.56),
        event.clientX - (box.left + box.width / 2),
      );
      const turn = (angle * 180) / Math.PI + 90;
      head.style.rotate = `${Math.max(-95, Math.min(95, turn > 180 ? turn - 360 : turn))}deg`;
    });
  };
  window.addEventListener('pointermove', aim, { passive: true });
  window.addEventListener('pointerdown', aim, { passive: true });
}

function shell() {
  const form = find<HTMLFormElement>('#shell');
  const input = find<HTMLInputElement>('#shell-input');
  const out = find<HTMLElement>('#shell-out');
  if (!form || !input || !out) return;
  const print = (text: string, className: string) => {
    const line = document.createElement('p');
    line.className = className;
    line.textContent = text;
    out.append(line);
    if (out.childElementCount > 14) out.firstElementChild!.remove();
  };
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { lines, go, clear } = answer(input.value);
    if (clear) out.replaceChildren();
    else if (input.value.trim()) print(`$ ${input.value}`, 'text-neo-green');
    lines.forEach((line) => print(line, 'text-white'));
    input.value = '';
    play('note', lines.length ? 7 : 2);
    if (go) setTimeout(() => location.assign(go), 900);
  });
  // A click anywhere in the window starts typing, like in a real terminal.
  form.parentElement?.addEventListener(
    'click',
    () => getSelection()?.isCollapsed !== false && input.focus({ preventScroll: true }),
  );
}
