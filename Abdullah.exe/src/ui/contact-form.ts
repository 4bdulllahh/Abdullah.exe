import { sendMessage, type SendResult } from '../lib/contact';

const EMAIL = 'abdullahworkaholic@gmail.com';
const MESSAGES: Record<SendResult, string> = {
  sent: 'Message sent. I will reply to your email soon.',
  failed: `Your message was not sent. Try again, or email me at ${EMAIL}.`,
  unknown: `I could not confirm that your message arrived. To be safe, email me at ${EMAIL}.`,
};

/** Without JavaScript the form still posts straight to FormSubmit. */
export function initContactForm() {
  const form = document.querySelector<HTMLFormElement>('#contact-form');
  const status = document.querySelector('#contact-status');
  const button = form?.querySelector('button');
  if (!form || !status || !button) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Sending your message...';
    const result = await sendMessage(form.action, new FormData(form));
    if (result === 'sent') form.reset();
    status.textContent = MESSAGES[result];
    button.disabled = false;
  });
}
