import { play } from './sound';

const CAB =
  '<svg viewBox="0 0 40 52"><g stroke="#000" stroke-width="3" stroke-linejoin="round"><path d="M20 10V0" stroke="var(--line)"/><path d="M4 50V14L20 6l16 8v36z" fill="#fbff48"/><path d="M9 44V18h22v26z" fill="#121212"/><path d="M14 44V32h12v12z" fill="#3b82f6"/><path d="M14 22h12v9H14z" fill="#f2c39b"/><path d="M12 23v-5h16v5z" fill="#ff2a2a"/></g><path d="M17 25h2v3h-2zM22 25h2v3h-2z" fill="#000"/></svg>';

/** A lift beside a long text. It stops where you are reading, and every floor you passed stays lit. */
export function initLift() {
  for (const shaft of document.querySelectorAll<HTMLElement>('[data-lift]')) {
    const floors = [...shaft.children] as HTMLElement[];
    const lift = document.createElement('div');
    lift.className = 'lift';
    lift.ariaHidden = 'true';
    lift.innerHTML = `<div class="lift-rope"></div><div class="lift-cab">${CAB}</div>`;
    shaft.append(lift);
    const [rope, cab] = lift.children as unknown as [HTMLElement, HTMLElement];
    let frame = 0;
    let reached = -1;
    const move = () => {
      frame = 0;
      const { top, height } = shaft.getBoundingClientRect();
      const line = innerHeight * 0.5;
      const y = Math.max(0, Math.min(height - 52, line - top - 26));
      cab.style.transform = `translateY(${y}px)`;
      rope.style.transform = `scaleY(${y / height})`;
      let last = -1;
      floors.forEach((floor, i) => {
        const read = floor.getBoundingClientRect().top < line;
        floor.classList.toggle('is-read', read);
        if (read) last = i;
      });
      if (last > reached) {
        if (reached >= 0) play('note', last * 2 + 3);
        reached = last;
      }
    };
    const ask = () => (frame ||= requestAnimationFrame(move));
    new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) window.addEventListener('scroll', ask, { passive: true });
      else window.removeEventListener('scroll', ask);
      ask();
    }).observe(shaft);
    new ResizeObserver(ask).observe(shaft);
  }
}
