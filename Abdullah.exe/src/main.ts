import { initCertRail } from './ui/cert-rail';
import { initContactForm } from './ui/contact-form';
import { initCursor } from './ui/cursor';
import { initMobileMenu, initProgressBar, initProjectFilter, initReveal } from './ui/page';
import { initPageTransitions, playBoot } from './ui/transitions';

initCursor();
initReveal();
initProgressBar();
initMobileMenu();
initCertRail();
initProjectFilter();
initContactForm();
void playBoot().then(initPageTransitions);
