import type { SupabaseClient } from '@supabase/supabase-js';
import { RequestFailed } from '../data/book';
import type { Database } from './database.types';

type Client = SupabaseClient<Database>;

/**
 * hidden: the server is not set up for it. unsupported: this browser cannot
 * do it. blocked: the user refused it in the settings of the device.
 */
export type PushState = 'hidden' | 'unsupported' | 'blocked' | 'off' | 'on';

interface Failure {
  error: { message: string; code: string } | null;
  status: number;
}
function check({ error, status }: Failure) {
  if (error) throw new RequestFailed(error.message, error.code, status);
}

async function findPushManager(): Promise<PushManager | undefined> {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) return;
  const found = await navigator.serviceWorker.getRegistration();
  return found && 'pushManager' in found ? found.pushManager : undefined;
}

async function fetchKey(client: Client): Promise<string | null> {
  const answer = await client
    .from('splitwise_connections')
    .select('push_key')
    .maybeSingle();
  check(answer);
  return answer.data?.push_key ?? null;
}

export async function readPushState(
  client: Client,
): Promise<{ state: PushState; key: string }> {
  const key = await fetchKey(client);
  if (!key) return { state: 'hidden', key: '' };
  const manager = await findPushManager();
  if (!manager) return { state: 'unsupported', key };
  if (Notification.permission === 'denied') return { state: 'blocked', key };
  const subscription = await manager.getSubscription();
  if (!subscription) return { state: 'off', key };
  // On only if the server knows this device too.
  const answer = await client
    .from('push_devices')
    .select('id')
    .eq('endpoint', subscription.endpoint)
    .maybeSingle();
  check(answer);
  return { state: answer.data ? 'on' : 'off', key };
}

/** Has to run directly after a tap, or the iPhone does not ask. */
export async function turnOnPush(client: Client, key: string): Promise<void> {
  if ((await Notification.requestPermission()) !== 'granted') return;
  const manager = await findPushManager();
  if (!manager) return;
  // One from an earlier sign-in would belong to a session that has ended.
  await (await manager.getSubscription())?.unsubscribe();
  const subscription = await manager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
  const { keys } = subscription.toJSON();
  try {
    check(
      await client.from('push_devices').insert({
        id: crypto.randomUUID(),
        endpoint: subscription.endpoint,
        p256dh: keys?.p256dh ?? '',
        auth: keys?.auth ?? '',
      }),
    );
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
}

export async function turnOffPush(client: Client): Promise<void> {
  const manager = await findPushManager();
  const subscription = await manager?.getSubscription();
  if (!subscription) return;
  check(
    await client
      .from('push_devices')
      .delete()
      .eq('endpoint', subscription.endpoint),
  );
  await subscription.unsubscribe();
}

/**
 * After signing out, also without internet. The server forgets the device by
 * itself when the session ends.
 */
export async function forgetPush(): Promise<void> {
  try {
    const manager = await findPushManager();
    await (await manager?.getSubscription())?.unsubscribe();
  } catch {
    // Without a session, the server has nobody to send to anyway.
  }
}
