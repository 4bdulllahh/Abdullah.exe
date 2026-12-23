import 'virtual:icons.css';
import { reduceMotion } from './lib/motion';
import { initAbout } from './ui/about';
import { initCertRail } from './ui/cert-rail';
import { initClimb } from './ui/climb';
import { initClue } from './ui/clue';
import { initContactForm } from './ui/contact-form';
import { initCursor } from './ui/cursor';
import { initFolk } from './ui/folk';
import { initHop } from './ui/hop';
import { initLeanAway } from './ui/lean-away';
import { initLift } from './ui/lift';
import { initMobileMenu, initProgressBar, initProjectFilter, initReveal } from './ui/page';
import { initSkillTree } from './ui/skill-tree';
import { initStreet } from './ui/street';
import { initSmoothScroll } from './ui/scroll';
import { initSound } from './ui/sound';
import { initTheme } from './ui/theme';
import { initTilt } from './ui/tilt';
import { initPageTransitions, playBoot } from './ui/transitions';

initTheme();
initSound();
initSmoothScroll();
initCursor();
initLeanAway();
initHop();
initClue();
initReveal();
initProgressBar();
initMobileMenu();
initCertRail();
initProjectFilter();
initTilt();
initContactForm();
initClimb();
initSkillTree();
initStreet();
initLift();
initAbout();
initFolk();

/** The visitor asked for less data, or the device is very small. */
const { connection, deviceMemory = 8 } = navigator as Navigator & {
  connection?: { saveData?: boolean };
  deviceMemory?: number;
};
const saveData = Boolean(connection?.saveData) || deviceMemory < 2;

/** The 3D headline. The normal one stays in place if 3D is not available. */
async function initHeadline() {
  const section = document.getElementById('hero');
  const title = section?.querySelector('h1');
  const canvas = document.querySelector<HTMLCanvasElement>('#headline');
  if (!section || !title || !canvas || reduceMotion || saveData) return () => {};
  try {
    // The 3D code is the heaviest part of the page, so everything else goes first.
    await new Promise((ready) =>
      'requestIdleCallback' in window
        ? requestIdleCallback(ready, { timeout: 1500 })
        : setTimeout(ready, 300),
    );
    const [{ startHeadline }] = await Promise.all([import('./three/headline'), document.fonts.ready]);
    return () => {
      startHeadline(section, title, canvas);
      title.classList.add('is-3d');
    };
  } catch (error) {
    console.warn('The 3D headline could not start:', error);
    return () => {};
  }
}

/** The hidden driving game. The list of places stays on the page if 3D is not available. */
async function initCity() {
  const city = document.getElementById('city');
  if (!city) return;
  try {
    const { startCity } = await import('./three/city');
    startCity(city);
    city.classList.add('is-ready');
  } catch (error) {
    console.warn('The city could not start:', error);
    city.classList.add('is-broken');
  }
}

void initCity();
const headline = initHeadline();
void playBoot().then(async (played) => {
  initPageTransitions(played);
  const start = await headline;
  try {
    start();
  } catch (error) {
    console.warn('The 3D headline could not start:', error);
  }
});
