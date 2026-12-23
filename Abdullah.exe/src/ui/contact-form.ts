import { reduceMotion } from '../lib/motion';
import { play } from './sound';
import { mailLink, sendMessage, type SendResult } from '../lib/contact';

const EMAIL = 'abdullahworkaholic@gmail.com';
const MESSAGES: Record<SendResult, string> = {
  sent: 'Message sent. I will reply to your email soon.',
  failed: 'Your message was not sent. Use this button to send it from your own email instead.',
  unknown: 'I could not confirm that your message arrived. To be safe, send it from your own email too.',
};

/** Without JavaScript the form still posts straight to Web3Forms. */
export function initContactForm() {
  const form = document.querySelector<HTMLFormElement>('#contact-form');
  const status = document.querySelector('#contact-status');
  const button = form?.querySelector('button');
  if (!form || !status || !button) return;

  const stamp = form.querySelector('.tx-stamp');
  // One lamp for every field that is filled in correctly.
  const fields = [...form.querySelectorAll<HTMLInputElement>('[required]')];
  const light = () => {
    const lamps = fields.filter((field) => field.validity.valid).length;
    if (lamps > Number(form.dataset.lamps ?? 0)) play('note', lamps * 2);
    form.dataset.lamps = String(lamps);
  };
  form.addEventListener('input', () => {
    light();
    delete form.dataset.state;
  });
  light();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Sending your message...';
    const body = new FormData(form);
    form.dataset.state = 'sending';
    play('whoosh');
    // The letter always gets to finish its trip, even when the answer is quicker.
    const trip = new Promise((done) => setTimeout(done, reduceMotion ? 0 : 1900));
    const [result] = await Promise.all([sendMessage(form.action, body), trip]);
    form.dataset.state = result === 'sent' ? 'sent' : 'failed';
    if (stamp) stamp.textContent = { sent: 'DELIVERED', failed: 'RETURNED', unknown: 'NO ANSWER' }[result];
    play(result === 'sent' ? 'found' : 'land');
    status.textContent = MESSAGES[result];
    if (result === 'sent') {
      form.reset();
      form.dataset.lamps = '0';
      document.dispatchEvent(new Event('folk-cheer'));
    } else {
      const link = document.createElement('a');
      link.href = mailLink(EMAIL, body);
      link.textContent = 'OPEN IN MY EMAIL APP';
      link.className =
        'press mt-4 block border-2 border-line bg-neo-yellow px-4 py-3 text-center shadow-hard';
      status.append(link);
    }
    button.disabled = false;
  });
}
