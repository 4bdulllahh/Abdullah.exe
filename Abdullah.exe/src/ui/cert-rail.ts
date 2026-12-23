import { reduceMotion } from '../lib/motion';

const SPEED = 45; // Pixels per second.
const RESUME_AFTER = 2500; // Quiet time after an interaction before it rolls again.

/** A row of certificates that rolls by itself, loops forever and can be dragged, flicked or stepped. */
export function initCertRail() {
  const found = document.querySelector<HTMLElement>('.cert-rail');
  if (!found) return;
  const rail = found;
  const originals = [...rail.querySelectorAll<HTMLElement>('.cert-card')];
  const count = originals.length;
  if (!count) return;

  // Three identical sets: we stay in the middle one and jump a whole set when we drift out of it.
  for (let i = 0; i < 2; i++) {
    for (const card of originals) {
      const clone = card.cloneNode(true) as HTMLElement;
      clone.inert = true;
      rail.append(clone);
    }
  }
  const cards = [...rail.querySelectorAll<HTMLElement>('.cert-card')];
  const left = (index: number) => cards[index]?.offsetLeft ?? 0;
  const centreOf = (index: number) =>
    left(index) + (cards[index]?.offsetWidth ?? 0) / 2 - rail.clientWidth / 2;

  let loop = left(count) - left(0);
  let pos = loop; // Our own copy, because the browser may round scrollLeft.
  let dragStart: { x: number; scroll: number } | null = null;
  let dragging = false;
  let hovering = false;
  let touching = false;
  let focused = false;
  let onScreen = true;
  let resumeAt = 0;

  const pause = (ms = RESUME_AFTER) => (resumeAt = performance.now() + ms);

  function wrap() {
    if (!loop) return;
    const shift = pos >= loop * 1.5 ? -loop : pos < loop * 0.5 ? loop : 0;
    if (!shift) return;
    pos += shift;
    if (dragStart) dragStart.scroll += shift;
    rail.scrollLeft = pos;
  }

  rail.scrollLeft = pos;
  window.addEventListener('resize', () => {
    loop = left(count) - left(0);
    wrap();
  });
  new IntersectionObserver(([entry]) => (onScreen = entry?.isIntersecting ?? false)).observe(rail);

  // Touch is left to the browser, so phones keep their natural flick.
  rail.addEventListener('pointerenter', (event) => (hovering = event.pointerType === 'mouse'));
  rail.addEventListener('pointerleave', () => {
    hovering = false;
    pause(800);
  });
  rail.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') touching = true;
    else if (event.button === 0) dragStart = { x: event.clientX, scroll: (pos = rail.scrollLeft) };
  });
  rail.addEventListener('pointermove', (event) => {
    if (!dragStart) return;
    if (event.buttons === 0) return release();
    const dx = event.clientX - dragStart.x;
    if (!dragging && Math.abs(dx) > 5) {
      dragging = true;
      rail.classList.add('is-dragging');
      rail.setPointerCapture(event.pointerId);
    }
    if (!dragging) return;
    pos = dragStart.scroll - dx;
    wrap();
    rail.scrollLeft = pos;
  });

  function release() {
    if (touching || dragging) pause();
    touching = false;
    dragStart = null;
    // A moment later, so the click that ends a drag is still ignored below.
    window.setTimeout(() => {
      dragging = false;
      rail.classList.remove('is-dragging');
    });
  }
  rail.addEventListener('pointerup', release);
  rail.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  rail.addEventListener(
    'click',
    (event) => {
      if (!dragging) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
  rail.addEventListener('dragstart', (event) => event.preventDefault());
  rail.addEventListener('wheel', () => pause(), { passive: true });
  // Only keyboard focus pauses the roll: a mouse drag focuses the rail too.
  rail.addEventListener('focusin', () => (focused = rail.matches(':focus-visible')));
  rail.addEventListener('focusout', () => {
    focused = false;
    pause(800);
  });

  const dots = originals.map((_, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'cert-dot w-3 h-3 border-2 border-white/40 bg-white/10 cursor-hover';
    dot.tabIndex = -1; // The dots are hidden from screen readers: arrows and keys do the same job.
    dot.addEventListener('click', () => {
      const targets = [i, i + count, i + 2 * count].map(centreOf);
      const nearest = targets.reduce((a, b) => (Math.abs(b - pos) < Math.abs(a - pos) ? b : a));
      pause(3000);
      rail.scrollTo({ left: nearest, behavior: 'smooth' });
    });
    return dot;
  });
  document.getElementById('cert-dots')?.append(...dots);

  function syncDots() {
    const distances = cards.map((_, i) => Math.abs(centreOf(i) - rail.scrollLeft));
    const active = distances.indexOf(Math.min(...distances)) % count;
    dots.forEach((dot, i) => dot.classList.toggle('is-active', i === active));
  }
  // Scrolling we did not cause (touch, trackpad, arrows) becomes the new position.
  rail.addEventListener(
    'scroll',
    () => {
      if (Math.abs(rail.scrollLeft - pos) > 2) pos = rail.scrollLeft;
      syncDots();
    },
    { passive: true },
  );
  syncDots();

  function step(direction: 1 | -1) {
    wrap();
    pause(3000);
    rail.scrollBy({ left: direction * (left(1) - left(0)), behavior: 'smooth' });
  }
  document.getElementById('cert-prev')?.addEventListener('click', () => step(-1));
  document.getElementById('cert-next')?.addEventListener('click', () => step(1));
  rail.tabIndex = 0;
  rail.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });

  if (reduceMotion) return;
  let last = performance.now();
  requestAnimationFrame(function tick(now) {
    const dt = Math.min(now - last, 50); // A tab coming back from the background must not lurch.
    last = now;
    if (onScreen && !hovering && !dragging && !touching && !focused && now >= resumeAt) {
      pos += (SPEED * dt) / 1000;
      wrap();
      rail.scrollLeft = pos;
    }
    requestAnimationFrame(tick);
  });
}
