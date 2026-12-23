import { initCertRail } from './ui/cert-rail';
import { initContactForm } from './ui/contact-form';
import { initCursor } from './ui/cursor';
import { initMobileMenu, initProgressBar, initProjectFilter, initReveal } from './ui/page';
import { initTheme } from './ui/theme';
import { initTilt } from './ui/tilt';
import { initPageTransitions, playBoot } from './ui/transitions';

initTheme();
initCursor();
initReveal();
initProgressBar();
initMobileMenu();
initCertRail();
initProjectFilter();
initTilt();
initContactForm();
void playBoot().then(initPageTransitions);
