import { useSyncExternalStore } from 'react';

/**
 * offline: the device has no internet. unreachable: it has, but the last
 * request to the server failed or took too long.
 */
export type Connection = 'online' | 'offline' | 'unreachable';

let isUnreachable = false;
const listeners = new Set<() => void>();

/** Called after every attempt to load the data. */
export function reportServer(isReachable: boolean) {
  if (isUnreachable === !isReachable) return;
  isUnreachable = !isReachable;
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

function getConnection(): Connection {
  if (!navigator.onLine) return 'offline';
  return isUnreachable ? 'unreachable' : 'online';
}

export const useConnection = () =>
  useSyncExternalStore(subscribe, getConnection);

/** Without a working connection, everything can be read but not changed. */
export const useIsReadOnly = () => useConnection() !== 'online';
