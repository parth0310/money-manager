// @vitest-environment node
import { createECDH, randomBytes, type ECDH } from 'node:crypto';
import { createRequire } from 'node:module';
import { afterEach, expect, test, vi } from 'vitest';
import { generateVAPIDKeys } from 'web-push';
import { handleSync } from './handler.ts';

// The part of web-push that encrypts. It can also read a message again.
const { decrypt } = createRequire(import.meta.url)('http_ece') as {
  decrypt: (body: Buffer, options: object) => Buffer;
};

const keys = generateVAPIDKeys();

function createDevice(name: string) {
  const secret = createECDH('prime256v1');
  secret.generateKeys();
  const auth = randomBytes(16).toString('base64url');
  const p256dh = secret.getPublicKey('base64url');
  const endpoint = `https://web.push.apple.com/${name}`;
  return { secret, row: { id: name, endpoint, p256dh, auth } };
}
const read = (body: ArrayBuffer, device: { secret: ECDH; row: object }) =>
  decrypt(Buffer.from(body), {
    version: 'aes128gcm',
    privateKey: device.secret,
    authSecret: (device.row as { auth: string }).auth,
  }).toString();

function pretend(
  devices: object[],
  { added = 2, waiting = 3, answers = {} as Record<string, () => Response> },
) {
  const sent: { name: string; headers: Headers; body: ArrayBuffer }[] = [];
  const removed: string[] = [];
  const connection = {
    user_id: 'anna',
    start_date: '2027-01-01',
    is_connected: true,
    last_sync_at: null,
    push_key: keys.publicKey,
  };
  const send = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const { hostname, pathname, searchParams } = new URL(request.url);
    if (hostname === 'web.push.apple.com') {
      const name = pathname.slice(1);
      const body = await request.arrayBuffer();
      sent.push({ name, headers: request.headers, body });
      return answers[name]?.() ?? new Response(null, { status: 201 });
    }
    if (hostname === 'secure.splitwise.com') {
      return Response.json({ user: { id: 7 }, expenses: [] });
    }
    if (pathname === '/auth/v1/user') return Response.json({ id: 'anna' });
    if (pathname.endsWith('apply_splitwise')) return Response.json({ added });
    if (pathname.endsWith('push_devices')) {
      if (request.method === 'DELETE') {
        removed.push(searchParams.get('id') ?? '');
        return new Response(null, { status: 204 });
      }
      return Response.json(devices);
    }
    if (pathname.endsWith('splitwise_imports')) {
      expect(searchParams.get('status')).toBe('eq.pending');
      return new Response(null, {
        headers: { 'content-range': `*/${waiting}` },
      });
    }
    return Response.json([connection]);
  };
  vi.stubGlobal('fetch', send);
  const run = (
    headers: Record<string, string> = { 'x-schedule-token': 'right' },
    pushKey: string | undefined = keys.privateKey,
  ) =>
    handleSync(
      new Request('https://functions.test', { method: 'POST', headers }),
      {
        supabaseUrl: 'https://supabase.test',
        publishableKey: 'public',
        secretKey: 'secret',
        splitwiseKey: 'sw-key',
        pushKey,
        fetch: send,
        wait: () => Promise.resolve(),
      },
    );
  return { run, sent, removed };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('sends only the number, readable only by the device', async () => {
  const phone = createDevice('phone');
  const { run, sent } = pretend([phone.row], {});
  expect((await run()).status).toBe(200);
  const [message] = sent;
  if (!message) throw new Error('Nothing was sent');
  expect(sent).toHaveLength(1);
  expect(read(message.body, phone)).toBe('{"waiting":3}');
  expect(Buffer.from(message.body).toString('latin1')).not.toContain('waiting');

  // What Apple asks for.
  const [, token = ''] =
    /^vapid t=([^,]+), k=/.exec(message.headers.get('authorization') ?? '') ??
    [];
  const claims = JSON.parse(
    Buffer.from(token.split('.')[1] ?? '', 'base64url').toString(),
  ) as { aud: string; exp: number; sub: string };
  expect(claims.aud).toBe('https://web.push.apple.com');
  expect(claims.sub).toMatch(/^https:\/\/\S+$/);
  expect(claims.exp - Date.now() / 1000).toBeLessThan(86_400);
  expect(message.headers.get('ttl')).toBe('86400');
});

test('stays quiet when nothing is new', async () => {
  const devices = [createDevice('phone').row];
  for (const counts of [{ added: 0 }, { waiting: 0 }]) {
    const { run, sent } = pretend(devices, counts);
    expect((await run()).status).toBe(200);
    expect(sent).toEqual([]);
  }
});

test('stays quiet after "Sync now", and before it is set up', async () => {
  const { run, sent } = pretend([createDevice('phone').row], {});
  expect((await run({ Authorization: 'Bearer good' })).status).toBe(200);
  expect((await run(undefined, '')).status).toBe(200);
  expect(sent).toEqual([]);
});

test('removes dead devices, and one problem does not stop the rest', async () => {
  const names = ['gone', 'busy', 'offline', 'phone'];
  const broken = { ...createDevice('broken').row, p256dh: 'x' };
  const { run, sent, removed } = pretend(
    [broken, ...names.map((name) => createDevice(name).row)],
    {
      answers: {
        gone: () => new Response(null, { status: 410 }),
        busy: () => new Response(null, { status: 500 }),
        offline: () => {
          throw new TypeError('fetch failed');
        },
      },
    },
  );
  expect((await run()).status).toBe(200);
  expect(sent.map(({ name }) => name).sort()).toEqual([...names].sort());
  expect(removed).toEqual(['eq.gone']);
});
