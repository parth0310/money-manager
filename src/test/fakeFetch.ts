import { vi } from 'vitest';
import type { FakeSupabase } from './fakeSupabase';

/** Lets component tests talk to the pretend server. */
export function answerFetchWith(server: FakeSupabase) {
  vi.stubGlobal('fetch', async (input: RequestInfo, init?: RequestInit) => {
    const request = new Request(input, { ...init, signal: null });
    const { status, body, headers } = server.handle({
      method: request.method,
      url: request.url,
      authorization: request.headers.get('authorization') ?? '',
      body: await request.text(),
    });
    return new Response(body === null ? null : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json', ...headers },
    });
  });
}
