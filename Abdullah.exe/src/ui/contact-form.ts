import { mailLink, sendMessage, type SendResult } from '../lib/contact';

const EMAIL = 'abdullahworkaholic@gmail.com';
const MESSAGES: Record<SendResult, string> = {
  sent: 'Message sent. I will reply to your email soon.',
  failed: 'Your message was not sent. Use this button to send it from your own email instead.',
  unknown: 'I could not confirm that your message arrived. To be safe, send it from your own email too.',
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
    const body = new FormData(form);
    const result = await sendMessage(form.action, body);
    status.textContent = MESSAGES[result];
    if (result === 'sent') {
      form.reset();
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
