const TIMEOUT_MS = 45_000; // FormSubmit sometimes needs over 10 seconds.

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
