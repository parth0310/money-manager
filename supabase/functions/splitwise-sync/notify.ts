import type { SupabaseClient } from '@supabase/supabase-js';
import { generateRequestDetails } from 'web-push';

interface Sender {
  /** The secret half of the key pair. Without it, nothing is sent. */
  pushKey: string | undefined;
  fetch: typeof fetch;
}

interface Device {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Whom a push service can contact about these messages. */
const SUBJECT = 'https://parth0310.github.io/money-manager/';
const DAY = 86_400;

/**
 * Tells every device how many expenses wait for a review. The message holds
 * only this number, because it can appear on a locked screen.
 */
export async function notifyDevices(
  server: SupabaseClient,
  userId: string,
  { pushKey, fetch }: Sender,
): Promise<void> {
  if (!pushKey) return;
  const [connection, devices, waiting] = await Promise.all([
    server
      .from('splitwise_connections')
      .select('push_key')
      .eq('user_id', userId)
      .maybeSingle<{ push_key: string | null }>(),
    server
      .from('push_devices')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', userId)
      .overrideTypes<Device[], { merge: false }>(),
    server
      .from('splitwise_imports')
      .select('status', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'pending'),
  ]);
  const publicKey = connection.data?.push_key;
  if (!publicKey || !waiting.count) return;
  const message = JSON.stringify({ waiting: waiting.count });

  // One broken device must not keep the others from getting the message.
  await Promise.allSettled(
    (devices.data ?? []).map(async ({ id, endpoint, p256dh, auth }) => {
      const { method, headers, body } = generateRequestDetails(
        { endpoint, keys: { p256dh, auth } },
        message,
        {
          vapidDetails: { subject: SUBJECT, publicKey, privateKey: pushKey },
          TTL: DAY,
          // A newer message replaces one that has not arrived yet.
          topic: 'review',
          contentEncoding: 'aes128gcm',
        },
      );
      const answer = await fetch(endpoint, {
        method,
        headers: Object.fromEntries(
          Object.entries(headers).map(([name, value]) => [name, String(value)]),
        ),
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      // The device switched notifications off, or the app was removed.
      if (answer.status === 404 || answer.status === 410) {
        await server.from('push_devices').delete().eq('id', id);
      }
    }),
  );
}
