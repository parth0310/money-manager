import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

interface ToastMessage {
  text: string;
  onUndo?: () => void;
}

type ShowToast = (text: string, onUndo?: () => void) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<ToastMessage | null>(null);
  const showToast = useCallback<ShowToast>((text, onUndo) => {
    setMessage({ text, onUndo });
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(
      () => {
        setMessage(null);
      },
      message.onUndo ? 10_000 : 4_000,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [message]);

  return (
    <ToastContext value={showToast}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex justify-center lg:bottom-6"
      >
        {message && (
          <div className="pointer-events-auto flex min-h-12 max-w-md items-center gap-2 rounded-xl bg-ink px-4 text-surface shadow-lg">
            <span className="py-2">{message.text}</span>
            {message.onUndo && (
              <button
                type="button"
                className="-mr-2 min-h-11 rounded-lg px-3 font-semibold underline underline-offset-4"
                onClick={() => {
                  message.onUndo?.();
                  setMessage(null);
                }}
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const showToast = use(ToastContext);
  if (!showToast) throw new Error('useToast needs a ToastProvider around it');
  return showToast;
}
