import { useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { primaryButton } from './styles';

/**
 * Keeps a copy of the app on the device, so it opens without internet, and
 * says when a new version is ready. The user decides when to reload.
 */
export function UpdatePrompt() {
  const registration = useRef<ServiceWorkerRegistration>(undefined);
  const {
    needRefresh: [isReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registered) => {
      registration.current = registered;
    },
  });

  // An installed app can stay open for weeks, so it looks on every return.
  useEffect(() => {
    const look = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      registration.current?.update().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', look);
    return () => {
      document.removeEventListener('visibilitychange', look);
    };
  }, []);

  return (
    <div role="status">
      {isReady && (
        <div className="fixed inset-x-4 top-[calc(0.5rem+env(safe-area-inset-top))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-card p-3 text-ink shadow-xl">
          <p className="min-w-0 flex-1 pl-1">
            <span className="block font-semibold">A new version is ready</span>
            <span className="block text-sm text-ink-muted">
              Save what you are typing first.
            </span>
          </p>
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              void updateServiceWorker();
            }}
          >
            Update
          </button>
        </div>
      )}
    </div>
  );
}
