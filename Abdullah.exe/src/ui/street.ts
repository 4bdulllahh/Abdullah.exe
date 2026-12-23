import { reduceMotion } from '../lib/motion';
import { play } from './sound';

/** The Works page: a street to walk along. A click on a building opens its story in a window. */
export function initStreet() {
  const street = document.querySelector<HTMLElement>('#street');
  const visit = document.querySelector<HTMLDialogElement>('#visit');
  const list = document.getElementById('project-list');
  if (!street || !visit || !list) return;
  const slot = visit.querySelector<HTMLElement>('#visit-slot')!;
  const count = visit.querySelector<HTMLElement>('#visit-count')!;
  const buildings = [...street.querySelectorAll<HTMLAnchorElement>('.bld')];

  // ---- Walking along ------------------------------------------------------------------------------
  const car = document.getElementById('street-car')!;
  const far = document.getElementById('street-far')!;
  let before = 0;
  let parked = 0;
  const follow = () => {
    const { scrollLeft, scrollWidth, clientWidth } = street;
    const way = scrollWidth - clientWidth;
    car.style.transform = `translateX(${(way > 0 ? scrollLeft / way : 0) * (clientWidth - car.getBoundingClientRect().width)}px)`;
    if (!reduceMotion) far.style.transform = `translateX(${-scrollLeft * 0.12}px)`;
    if (Math.abs(scrollLeft - before) > 1) {
      car.classList.toggle('is-back', scrollLeft < before);
      car.classList.add('is-driving');
    }
    before = scrollLeft;
    clearTimeout(parked);
    parked = window.setTimeout(() => car.classList.remove('is-driving'), 160);
  };
  street.addEventListener('scroll', follow, { passive: true });
  new ResizeObserver(follow).observe(street);
  const walk = (way: number) =>
    street.scrollBy({ left: way * street.clientWidth * 0.75, behavior: reduceMotion ? 'instant' : 'smooth' });
  document.getElementById('street-prev')?.addEventListener('click', () => walk(-1));
  document.getElementById('street-next')?.addEventListener('click', () => walk(1));

  // Touch keeps its own flick. A mouse can drag.
  let from: { x: number; left: number } | undefined;
  let dragged = false;
  street.addEventListener('pointerdown', (event) => {
    dragged = false;
    if (event.pointerType === 'mouse' && event.button === 0)
      from = { x: event.clientX, left: street.scrollLeft };
  });
  window.addEventListener('pointermove', (event) => {
    if (!from) return;
    if (!event.buttons) return (from = undefined);
    if (Math.abs(event.clientX - from.x) > 6) dragged = true;
    if (dragged) street.scrollLeft = from.left - (event.clientX - from.x);
  });
  window.addEventListener('pointerup', () => (from = undefined));
  street.addEventListener('dragstart', (event) => event.preventDefault());

  // ---- Going inside -------------------------------------------------------------------------------
  let inside: HTMLElement | undefined;
  let place: Comment | undefined;
  let at = -1;

  /** The card moves into the window and back, so its address stays unique and the list stays complete. */
  function putBack() {
    if (inside && place) place.replaceWith(inside);
    inside = place = undefined;
  }
  function enter(i: number) {
    const card = document.getElementById(buildings[i]!.hash.slice(1));
    if (!card) return;
    putBack();
    at = i;
    place = document.createComment('visiting');
    card.replaceWith(place);
    inside = card;
    card.classList.add('active');
    card.querySelector('details')!.open = true;
    slot.replaceChildren(card);
    visit!.scrollTop = 0;
    const open = buildings.filter((b) => !b.hidden);
    count.textContent = `BUILDING ${open.indexOf(buildings[i]!) + 1} OF ${open.length}`;
    history.replaceState(history.state, '', buildings[i]!.hash);
    if (!visit!.open) visit!.showModal();
    if (!reduceMotion) card.animate([{ scale: '0.9', translate: '0 40px' }, { scale: '1' }], { duration: 320, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' }); // prettier-ignore
    play('knock');
  }
  function next(way: 1 | -1) {
    const open = buildings.filter((b) => !b.hidden);
    const target = open[(open.indexOf(buildings[at]!) + way + open.length) % open.length];
    if (!target) return;
    enter(buildings.indexOf(target));
    target.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
  }
  buildings.forEach((building, i) =>
    building.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (!dragged) enter(i);
    }),
  );
  visit.querySelector('#visit-prev')?.addEventListener('click', () => next(-1));
  visit.querySelector('#visit-next')?.addEventListener('click', () => next(1));
  visit.querySelector('#visit-close')?.addEventListener('click', () => visit.close());
  visit.addEventListener('click', (event) => event.target === visit && visit.close());
  visit.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') next(1);
    if (event.key === 'ArrowLeft') next(-1);
  });
  visit.addEventListener('close', () => {
    putBack();
    history.replaceState(history.state, '', location.pathname + location.search);
    buildings[at]?.focus({ preventScroll: true });
  });

  // Links such as work.html#dekor go straight to that building.
  const arrive = () => {
    const i = buildings.findIndex((b) => b.hash === location.hash);
    if (!location.hash || i < 0) return;
    buildings[i]!.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
    enter(i);
  };
  window.addEventListener('hashchange', arrive);
  arrive();

  const toggle = document.getElementById('list-toggle')!;
  toggle.addEventListener('click', () => {
    const open = list.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'FOLD THE LIST' : 'READ THEM ALL AS A LIST';
    window.dispatchEvent(new Event('resize'));
  });
}
