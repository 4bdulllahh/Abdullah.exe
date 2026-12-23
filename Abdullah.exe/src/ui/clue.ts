import { reduceMotion } from '../lib/motion';
import { play } from './sound';

const HITS = 4;
const WORD = 'drive';
const CALLS = ['psst', 'hey!', 'click me', "i'm a secret", 'over here', "don't tell anyone"];
const OUCH = ['ow!', 'again!', 'one more!'];
const NEON = ['#fbff48', '#ff70a6', '#33ff57', '#3b82f6', '#ff9f1c', '#a855f7', '#ff2a2a'];

/** Goes through a real link, so the page change plays its curtain. */
function enterCity() {
  const link = document.createElement('a');
  link.href = '/city.html';
  link.hidden = true;
  document.body.append(link);
  link.click();
}

function shatter(block: HTMLElement) {
  const { left, top, width } = block.getBoundingClientRect();
  block.style.opacity = '0';
  for (let i = 0; i < 16; i++) {
    const shard = document.createElement('i');
    shard.className = 'clue-shard';
    const size = width / 4;
    const x = i % 4;
    const y = Math.floor(i / 4);
    const force = 0.6 + Math.random() * 0.9;
    shard.style.cssText = `left:${left + x * size}px;top:${top + y * size}px;width:${size}px;height:${size}px;background:${NEON[i % 7]}`;
    document.body.append(shard);
    shard
      .animate(
        [
          { transform: 'none' },
          {
            transform: `translate(${(x - 1.5) * 170 * force}px, ${(y - 2.5) * 130 * force}px) rotate(${(x - 1.5) * 200}deg)`,
            offset: 0.45,
            easing: 'ease-in',
          },
          { transform: `translate(${(x - 1.5) * 260 * force}px, 100vh) rotate(${(x - 1.5) * 500}deg)` },
        ],
        { duration: 1100, easing: 'ease-out', fill: 'forwards' },
      )
      .finished.finally(() => shard.remove());
  }
}

/** The two hidden ways into the driving game: a block that breaks, and a secret word. */
export function initClue() {
  const block = document.getElementById('clue');
  let hits = 0;
  const pupils = block?.querySelector<SVGElement>('.clue-pupils');
  // The block watches the mouse.
  if (block && pupils) {
    window.addEventListener('pointermove', ({ clientX, clientY }) => {
      const { left, top, width, height } = block.getBoundingClientRect();
      const x = clientX - left - width / 2;
      const y = clientY - top - height / 2;
      const far = Math.max(1, Math.hypot(x, y) / 4);
      pupils.style.transform = `translate(${x / far}px, ${y / far}px)`;
    });
  }
  const bubble = document.getElementById('clue-says');
  let call = 0;
  let hush = 0;
  function speak(words: string, time = 2400) {
    if (!bubble) return;
    bubble.textContent = words;
    bubble.classList.add('is-on');
    clearTimeout(hush);
    hush = window.setTimeout(() => bubble.classList.remove('is-on'), time);
  }
  if (bubble) {
    const callOut = () => {
      if (!hits && !document.hidden) speak(CALLS[call++ % CALLS.length]!);
    };
    window.setTimeout(callOut, 1800);
    window.setInterval(callOut, 5200);
  }
  block?.addEventListener('click', () => {
    if (hits >= HITS) return;
    hits++;
    if (hits < HITS) speak(OUCH[hits - 1]!, 4000);
    block.dataset.hits = String(hits);
    if (hits < HITS) {
      play('knock');
      if (reduceMotion) return;
      const tilt = hits * 5;
      block.animate(
        [
          { rotate: '0deg' },
          { rotate: `${tilt}deg`, scale: '0.9' },
          { rotate: `-${tilt}deg` },
          { rotate: '0deg' },
        ],
        { duration: 260 },
      );
      return;
    }
    play('smash');
    if (reduceMotion) {
      enterCity();
      return;
    }
    shatter(block);
    window.setTimeout(enterCity, 550);
  });
  // The Back button can bring back a page where the block is already broken.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || !block) return;
    hits = 0;
    delete block.dataset.hits;
    block.style.opacity = '';
  });

  if (document.getElementById('city')) return;
  let typed = '';
  window.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('input, textarea')) return;
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
    typed = (typed + event.key.toLowerCase()).slice(-WORD.length);
    if (typed !== WORD) return;
    typed = '';
    play('found');
    enterCity();
  });
}
