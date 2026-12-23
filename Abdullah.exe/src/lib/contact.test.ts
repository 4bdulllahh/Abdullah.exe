import { afterEach, expect, test, vi } from 'vitest';
import { sendMessage } from './contact';

const url = 'https://formsubmit.co/me@example.com';
const reply = (body: string) => vi.fn(() => Promise.resolve(new Response(body)));

vi.spyOn(console, 'error').mockImplementation(() => {});
afterEach(() => vi.unstubAllGlobals());

test('sends to the ajax address and reports success', async () => {
  const fetch = reply('{"success":"true"}');
  vi.stubGlobal('fetch', fetch);
  expect(await sendMessage(url, new FormData())).toBe('sent');
  expect(fetch).toHaveBeenCalledWith('https://formsubmit.co/ajax/me@example.com', expect.anything());
});

test.each(['{"success":"false"}', '{}', 'null', '<html>'])('does not claim success for %s', async (body) => {
  vi.stubGlobal('fetch', reply(body));
  expect(await sendMessage(url, new FormData())).toBe('failed');
});

test('tells offline apart from a slow answer', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  expect(await sendMessage(url, new FormData())).toBe('failed');
  vi.stubGlobal('fetch', () => Promise.reject(new DOMException('slow', 'TimeoutError')));
  expect(await sendMessage(url, new FormData())).toBe('unknown');
});
