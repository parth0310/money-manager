import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** Whether the device has a connection. Changes the screen when that changes. */
export const useIsOffline = () =>
  useSyncExternalStore(subscribe, () => !navigator.onLine);
