const TIMEOUT_MS = 15_000;

export type SendResult = 'sent' | 'failed' | 'unknown';

/** Sends the form to FormSubmit. "unknown" means no answer came in time, so it may have arrived. */
export async function sendMessage(action: string, body: FormData): Promise<SendResult> {
  try {
    const res = await fetch(action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data: unknown = await res.json();
    // FormSubmit answers 200 with success "false" when it did not deliver.
    if (data && typeof data === 'object' && 'success' in data && String(data.success) === 'true') {
      return 'sent';
    }
    console.error('Contact form was refused:', data);
    return 'failed';
  } catch (error) {
    console.error('Contact form:', error);
    return error instanceof DOMException && error.name === 'TimeoutError' ? 'unknown' : 'failed';
  }
}

/** A link that opens the visitor's own email app with their message filled in. */
export function mailLink(to: string, body: FormData) {
  const text = (name: string) => String(body.get(name) ?? '');
  const subject = encodeURIComponent(`Message from ${text('name')}`);
  return `mailto:${to}?subject=${subject}&body=${encodeURIComponent(text('message'))}`;
}
