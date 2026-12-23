import { afterEach, expect, test, vi } from 'vitest';
import { mailLink, sendMessage } from './contact';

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

test('the backup link keeps the whole message', () => {
  const body = new FormData();
  body.set('name', 'A & B');
  body.set('message', 'Hi?\nLine 2 & more');
  const url = new URL(mailLink('me@example.com', body));
  expect(url.pathname).toBe('me@example.com');
  expect(url.searchParams.get('subject')).toBe('Message from A & B');
  expect(url.searchParams.get('body')).toBe('Hi?\nLine 2 & more');
});
