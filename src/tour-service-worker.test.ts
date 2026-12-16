import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

function worker() {
  const handlers = new Map<string, (event: unknown) => void>();
  const put = vi.fn<(key: Request | string, response: Response) => Promise<void>>().mockResolvedValue(undefined);
  const match = vi.fn<(request: Request | string) => Promise<Response | undefined>>().mockResolvedValue(undefined);
  const fetch = vi.fn<(request: Request) => Promise<Response>>().mockResolvedValue(new Response('bytes'));
  runInNewContext(source, {
    Request, Response, URL, fetch,
    self: { location: { origin: 'https://tour.example' }, addEventListener: handlers.set.bind(handlers) },
    caches: { match, open: async () => ({ put }) }
  });
  return {
    put, match, fetch,
    request(path: string, mode: RequestMode = 'cors') {
      const request = new Request(new URL(path, 'https://tour.example'));
      if (mode === 'navigate') Object.defineProperty(request, 'mode', { value: mode });
      let response: Promise<Response> | undefined;
      let done: Promise<void> | undefined;
      handlers.get('fetch')?.({
        request,
        respondWith: (promise: Promise<Response>) => { response = promise; },
        waitUntil: (promise: Promise<void>) => { done = promise; }
      });
      return { response, done };
    }
  };
}

it('returns panorama bytes before the cache write finishes', async () => {
  const sw = worker();
  let finish!: () => void;
  sw.put.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
  const { response, done } = sw.request('/mainimages/panorama.webp');
  try {
    expect(await (await response)?.text()).toBe('bytes');
    expect(sw.put).toHaveBeenCalledOnce();
  } finally {
    finish?.();
  }
  await done;
});

it('serves cached hashed assets without a network request and leaves Admin navigation uncached', async () => {
  const sw = worker();
  sw.match.mockResolvedValueOnce(new Response('cached'));
  const { response } = sw.request('/_next/static/chunks/hash.js');
  expect(await (await response)?.text()).toBe('cached');
  expect(sw.request('/admin/tour', 'navigate').response).toBeUndefined();
  expect(sw.fetch).not.toHaveBeenCalled();
});

it('uses the public start page offline and does not overwrite it with a scene deep link', async () => {
  const sw = worker();
  const deepLink = sw.request('/?scene=hotel', 'navigate');
  expect(await (await deepLink.response)?.text()).toBe('bytes');
  await deepLink.done;
  expect(sw.put).not.toHaveBeenCalled();
  sw.fetch.mockRejectedValueOnce(new Error('offline'));
  sw.match.mockResolvedValueOnce(new Response('start page'));
  expect(await (await sw.request('/?scene=hotel', 'navigate').response)?.text()).toBe('start page');
});
