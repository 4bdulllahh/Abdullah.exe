import { HALF, makePerson, stepPerson, type Ground, type Person } from '../lib/folk';
import { reduceMotion } from '../lib/motion';
import { CHATS, CREW, GRAB, HERE, LAND, NIGHT, POKE, WORK } from './folk-lines';
import { play } from './sound';

const root = document.documentElement;
/** Everything with a flat top edge that people can live on. */
const HOMES = '.tilt, .step, [data-home]';
const TALL = 46;

const HATS = {
  helmet: '<path d="M6 9V7a7 6 0 0 1 14 0v2h3v3H4V9z" fill="#fbff48"/>',
  cap: '<path d="M6 11V6h13v2h6v3z" fill="#121212"/>',
  straw: '<path d="M9 9V4h9v5h7v3H1V9z" fill="#ff9f1c"/>',
  hair: '<path d="M5 13V5h16v8h-3V9H8v4z" fill="#121212"/>',
};
const TOOLS = {
  hammer: '<path d="M20 25h12" /><path d="M30 20h5v9h-5z" fill="#9a97ab"/>',
  paint: '<path d="M20 25h9v-6" /><path d="M24 14h11v5H24z" fill="#33ff57"/>',
  broom: '<path d="M22 14l8 22" /><path d="M26 33l9 1 1 5h-12z" fill="#ff9f1c"/>',
  water: '<path d="M21 23h9v8h-9zM30 25l5-4" fill="#3b82f6"/>',
  letter: '<path d="M20 21h13v9H20zM20 21l6.500 5 6.500-5" fill="#fffdf5"/>',
  laptop: '<path d="M20 28h12M32 28l3-9" /><path d="M20 26h12v3H20z" fill="#9a97ab"/>',
};
/** Small things on the roofs. They make a card look like a building. */
const ROOFS = [
  '<path d="M12 40V12M4 18h16M7 25h10" /><circle class="roof-lamp" cx="12" cy="9" r="4" fill="#ff2a2a"/>',
  '<path d="M4 40V16h16v24z" fill="#ff2a2a"/><path d="M2 12h20v6H2z" fill="#121212"/><g class="roof-smoke" fill="#fffdf5"><circle cx="12" cy="6" r="4"/><circle cx="16" cy="4" r="5"/></g>',
  '<path d="M6 40V28M18 40V28" /><path d="M2 28V12l10-7 10 7v16z" fill="#a855f7"/><path d="M2 18h20"/>',
  '<path d="M6 40l2-12h10l2 12z" fill="#ff9f1c"/><path d="M13 28V16"/><g class="roof-leaf" fill="#33ff57"><path d="M13 20C4 20 3 12 4 8c7 0 9 5 9 12zM13 18c0-8 4-12 10-12 0 7-4 12-10 12z"/></g>',
  '<path d="M12 40V26M5 40h14"/><g class="roof-dish"><path d="M2 14a13 13 0 0 0 20 12z" fill="#fffdf5"/><path d="M12 20l8-9"/></g>',
];

const draw = ({ job, hat, shirt, skin }: (typeof CREW)[number]) =>
  `<svg viewBox="0 0 26 40" aria-hidden="true"><g stroke="#000" stroke-width="2.500" stroke-linejoin="round">
<path class="leg leg-a" d="M8 28h5v11H7z" fill="#4f63b5"/><path class="leg leg-b" d="M13 28h5v11h-6z" fill="#4f63b5"/>
<path class="arm arm-b" d="M4 20h5v10H4z" fill="${skin}"/>
<path d="M7 18h12v13H7z" fill="${shirt}"/>
<path d="M6 6h14v13H6z" fill="${skin}"/>${HATS[hat]}
<g class="arm arm-a"><g fill="none">${TOOLS[job]}</g><path d="M17 20h5v10h-5z" fill="${skin}"/></g></g>
<g class="eyes" fill="#121212"><path d="M12 12h2v4h-2zM17 12h2v4h-2z"/></g></svg>`;

interface Citizen {
  person: Person;
  el: HTMLElement;
  says: HTMLElement;
  crew: (typeof CREW)[number];
  throws: number;
  hush: number;
  /** No waving at the mouse until this moment. */
  shy: number;
}

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

/** Little people who live on the cards of every page. They work, climb and sleep, and can be picked up. */
export function initFolk() {
  if (document.getElementById('city')) return;
  // Nobody lives in a list that is folded away.
  const homes = [...document.querySelectorAll<HTMLElement>(HOMES)].filter((el) => el.offsetParent);
  const street = homes.length - 1; // The footer.
  if (street < 0) return;
  const page = location.pathname.split('/').pop()?.replace('.html', '') || 'index';
  const layer = document.createElement('div');
  layer.id = 'folk';
  layer.ariaHidden = 'true';
  document.body.append(layer);

  // ---- Where the roofs are ------------------------------------------------------------------------
  const angles = homes.map((el) => (parseFloat(getComputedStyle(el).rotate) || 0) * (Math.PI / 180));
  const grounds: Ground[] = homes.map(() => ({ left: 0, right: 0, top: 0, bottom: 0 }));
  const shown = homes.map(() => false);
  function measure(i: number) {
    const el = homes[i]!;
    const box = el.getBoundingClientRect();
    // A leaning card is a little smaller than the box around it.
    const lost = angles[i] ? (box.height - el.offsetHeight) / 2 : 0;
    Object.assign(grounds[i]!, {
      left: box.left + scrollX,
      right: box.right + scrollX,
      top: box.width ? box.top + scrollY + lost : -9999,
      bottom: box.bottom + scrollY,
    });
  }
  /** How much lower or higher a leaning roof is at this place. */
  function tilt(home: number | undefined, x: number) {
    if (home === undefined || !angles[home]) return 0;
    const { left, right } = grounds[home]!;
    return Math.tan(angles[home]!) * (x - (left + right) / 2);
  }

  // ---- Who lives where ----------------------------------------------------------------------------
  const phone = innerWidth < 768;
  // The secret word needs a keyboard.
  const here = (HERE[page] ?? []).filter((line) => !phone || !line.includes('typing'));
  const citizens: Citizen[] = [];
  homes.forEach((_, i) => measure(i));
  function move(home: number, share: number) {
    const crew = CREW[citizens.length % CREW.length]!;
    const el = document.createElement('div');
    el.className = 'folk';
    el.innerHTML = `<b></b>${draw(crew)}`;
    layer.append(el);
    const says = el.querySelector('b')!;
    citizens.push({
      person: makePerson(home, grounds[home]!, share),
      el,
      says,
      crew,
      throws: 0,
      hush: 0,
      shy: 0,
    });
  }
  const every = phone ? 3 : 2;
  homes.forEach((home, i) => {
    if (i === street) return;
    if (i % every === 0 || home.dataset.home === 'busy') move(i, 0.2 + ((i * 37) % 60) / 100);
  });
  for (const share of phone ? [0.3, 0.7] : [0.15, 0.4, 0.62, 0.85]) move(street, share);

  const roofs = homes.flatMap((home, i) => {
    if (i === street || !home.matches('.tilt, .step') || i % 3 === 2) return [];
    const el = document.createElement('div');
    el.className = 'roof';
    el.innerHTML = `<svg viewBox="0 0 24 40"><g fill="none" stroke="var(--line)" stroke-width="2.500">${ROOFS[i % ROOFS.length]}</g></svg>`;
    layer.append(el);
    return [{ el, home: i, side: i % 2 ? 22 : -46 }];
  });

  function speak(who: Citizen, words: string, seconds = 2.6) {
    who.says.textContent = words;
    who.el.classList.add('is-talking');
    // Near the edge of the screen the bubble opens to the other side.
    who.el.classList.toggle('is-right', who.person.x - scrollX > innerWidth * 0.6);
    clearTimeout(who.hush);
    who.hush = window.setTimeout(() => who.el.classList.remove('is-talking'), seconds * 1000);
  }

  // ---- Drawing ------------------------------------------------------------------------------------
  function put(who: Citizen) {
    const { x, y, mood, way, home } = who.person;
    who.el.style.transform = `translate(${x - HALF}px, ${y - TALL + tilt(home, x)}px) rotate(${home === undefined ? 0 : angles[home]!}rad)`;
    if (who.el.dataset.mood !== mood) who.el.dataset.mood = mood;
    who.el.classList.toggle('is-left', way < 0);
  }
  function putRoofs() {
    for (const { el, home, side } of roofs) {
      if (!shown[home]) continue;
      const { left, right, top } = grounds[home]!;
      el.style.visibility = 'visible';
      el.style.transform = `translate(${side > 0 ? left + side : right + side}px, ${top - 40}px)`;
    }
  }
  const onScreen = (y: number) => y > scrollY - 80 && y < scrollY + innerHeight + 120;

  let last = 0;
  let frame = 0;
  const mouse = { x: -999, y: -999 };
  function tick(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const dark = root.dataset.theme === 'dark';
    // All reading first and all writing after it, or the browser would lay out the page again and again.
    for (let i = 0; i < homes.length; i++) if (shown[i]) measure(i);
    let awake = false;
    for (const who of citizens) {
      const { person } = who;
      const near = onScreen(person.y) || person.home === undefined;
      who.el.classList.toggle('is-off', !near);
      if (!near) continue;
      awake = true;
      const before = person.mood;
      const hard = stepPerson(person, grounds, dt, Math.random, dark);
      // Nobody leaves the page.
      const wall = root.clientWidth - HALF - 4;
      if (person.x < HALF + 4 || person.x > wall) {
        person.x = Math.max(HALF + 4, Math.min(wall, person.x));
        person.vx *= -0.5;
      }
      if (hard) {
        play('land', 0, 0.3);
        speak(who, pick(LAND));
      } else if (person.mood !== before) {
        if (person.mood === 'work' && Math.random() < 0.3) speak(who, pick([...WORK[who.crew.job], ...here]));
        if (person.mood === 'sleep') speak(who, pick(NIGHT), 6);
      }
      const free = person.mood === 'walk' || person.mood === 'idle' || person.mood === 'sit';
      if (free && now > who.shy && Math.hypot(mouse.x - person.x, mouse.y - person.y + 20) < 90) {
        Object.assign(person, { mood: 'wave', left: 1.3, way: mouse.x < person.x ? -1 : 1 });
        who.shy = now + 7000;
      }
    }
    chat(now);
    for (const who of citizens) if (!who.el.classList.contains('is-off')) put(who);
    putRoofs();
    if (awake) frame = requestAnimationFrame(tick);
  }
  /** Two people who meet stop for a chat. */
  let chatty = 6000;
  function chat(now: number) {
    if (now < chatty) return;
    chatty = now + 1500;
    const free = citizens.filter((c) => c.person.home !== undefined && c.person.mood === 'walk');
    for (const a of free) {
      const b = free.find(
        (c) => c !== a && c.person.home === a.person.home && Math.abs(c.person.x - a.person.x) < 60,
      );
      if (!b) continue;
      const [first, second] = pick(CHATS);
      Object.assign(a.person, { mood: 'talk', left: 4.4, way: b.person.x > a.person.x ? 1 : -1 });
      Object.assign(b.person, { mood: 'talk', left: 4.4, way: b.person.x > a.person.x ? -1 : 1 });
      speak(a, first, 2);
      window.setTimeout(() => speak(b, second, 2), 2100);
      chatty = now + 14000;
      return;
    }
  }
  function wake() {
    if (frame || document.hidden) return;
    if (reduceMotion) {
      homes.forEach((_, i) => measure(i));
      for (const who of citizens) {
        const { person } = who;
        const ground = person.home === undefined ? undefined : grounds[person.home];
        if (ground) person.y = ground.top;
        put(who);
      }
      shown.fill(true);
      putRoofs();
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const watcher = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries)
        shown[homes.indexOf(target as HTMLElement)] = isIntersecting;
      wake();
    },
    { rootMargin: '120px' },
  );
  for (const home of homes) watcher.observe(home);
  new ResizeObserver(() => {
    homes.forEach((_, i) => measure(i));
    for (const { person } of citizens) {
      const ground = person.home === undefined ? undefined : grounds[person.home];
      if (!ground) continue;
      person.y = ground.top;
      person.x = Math.max(ground.left + HALF, Math.min(ground.right - HALF, person.x));
    }
    wake();
  }).observe(document.body);
  document.addEventListener('scroll', wake, { passive: true });

  // ---- Picking people up --------------------------------------------------------------------------
  let grab: { who: Citizen; x: number; y: number; at: number; moved: number } | undefined;
  layer.addEventListener('pointerdown', (event) => {
    const el = (event.target as Element).closest('.folk');
    const who = citizens.find((c) => c.el === el);
    if (!who || event.button) return;
    event.preventDefault();
    who.el.setPointerCapture(event.pointerId);
    grab = { who, x: event.pageX, y: event.pageY, at: event.timeStamp, moved: 0 };
  });
  layer.addEventListener('pointermove', (event) => {
    if (!grab) return;
    const { person } = grab.who;
    const [dx, dy] = [event.pageX - grab.x, event.pageY - grab.y];
    const dt = Math.max(0.008, (event.timeStamp - grab.at) / 1000);
    grab.moved += Math.hypot(dx, dy);
    if (grab.moved < 6) return;
    if (person.mood !== 'held') {
      play('hop');
      speak(grab.who, grab.who.throws > 3 ? 'Not again...' : pick(GRAB));
      Object.assign(person, { mood: 'held', home: undefined, vx: 0, vy: 0 });
    }
    Object.assign(grab, { x: event.pageX, y: event.pageY, at: event.timeStamp });
    person.x = event.pageX;
    person.y = event.pageY + TALL * 0.4;
    person.vx = person.vx * 0.7 + (dx / dt) * 0.3;
    person.vy = person.vy * 0.7 + (dy / dt) * 0.3;
    put(grab.who);
  });
  const letGo = () => {
    if (!grab) return;
    const { who } = grab;
    const { person } = who;
    grab = undefined;
    if (person.mood === 'held') {
      who.throws++;
      const most = (v: number) => Math.max(-900, Math.min(900, v));
      Object.assign(person, { mood: 'fall', vx: most(person.vx), vy: most(person.vy) });
      if (reduceMotion) {
        for (let i = 0; i < 600 && person.home === undefined; i++)
          stepPerson(person, grounds, 1 / 60, Math.random);
      }
      wake();
      return;
    }
    if (person.home === undefined) return;
    play('hop');
    speak(
      who,
      Math.random() < 0.3 ? `I am ${who.crew.name}.` : pick([...POKE, ...WORK[who.crew.job], ...here]),
    );
    if (!reduceMotion) Object.assign(person, { mood: 'wave', left: 1.4 });
  };
  layer.addEventListener('pointerup', letGo);
  layer.addEventListener('pointercancel', letGo);
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') Object.assign(mouse, { x: event.pageX, y: event.pageY });
  });
  // Knocking on a building makes the people on it jump.
  document.addEventListener('pointerdown', (event) => {
    const home = (event.target as Element).closest<HTMLElement>(HOMES);
    const i = home ? homes.indexOf(home) : -1;
    if (i < 0 || i === street || reduceMotion) return;
    for (const { person } of citizens) {
      if (person.home === i)
        Object.assign(person, { home: undefined, mood: 'fall', vx: 0, vy: -330, y: person.y - 2 });
    }
  });
  // A message arrived: everyone in sight jumps.
  document.addEventListener('folk-cheer', () => {
    for (const who of citizens) {
      if (who.el.classList.contains('is-off') || who.person.home === undefined) continue;
      speak(who, pick(['Mail!', 'It arrived!', 'Woohoo!']), 3);
      if (!reduceMotion)
        Object.assign(who.person, { home: undefined, mood: 'fall', vx: 0, vy: -520, y: who.person.y - 2 });
    }
  });
  const guide = citizens[0]!;
  window.setTimeout(
    () => speak(guide, page === 'index' ? 'Pick me up!' : pick(here.length ? here : POKE), 5),
    3500,
  );
}
