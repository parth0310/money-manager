import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';

type Handler = (event: object) => void;

/** Runs public/push.js as a phone would in the background. */
function load(windows: object[] = []) {
  const handlers: Record<string, Handler> = {};
  const showNotification = vi.fn(() => Promise.resolve());
  const openWindow = vi.fn(() => Promise.resolve());
  const self = {
    addEventListener: (name: string, handler: Handler) => {
      handlers[name] = handler;
    },
    registration: {
      showNotification,
      scope: 'https://app.test/money-manager/',
    },
    clients: { matchAll: () => Promise.resolve(windows), openWindow },
  };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call
  new Function('self', readFileSync('public/push.js', 'utf8'))(self);
  const fire = async (name: string, event: object) => {
    let work: unknown;
    handlers[name]?.({
      ...event,
      waitUntil: (promise: unknown) => {
        work = promise;
      },
    });
    // The phone may stop the script as soon as this is done.
    expect(work).toBeInstanceOf(Promise);
    await work;
  };
  return { fire, showNotification, openWindow };
}

test.each([
  ['1 expense to review', { json: () => ({ waiting: 1 }) }],
  ['4 expenses to review', { json: () => ({ waiting: 4 }) }],
  ['Expenses to review', { json: () => ({}) }],
  ['Expenses to review', null],
])('always shows a message: %s', async (body, data) => {
  const { fire, showNotification } = load();
  await fire('push', { data });
  expect(showNotification).toHaveBeenCalledExactlyOnceWith(
    'Splitwise',
    expect.objectContaining({ body }),
  );
});

test('a tap opens the review list, in the open app if there is one', async () => {
  const notification = { close: vi.fn() };
  const closed = load();
  await closed.fire('notificationclick', { notification });
  expect(notification.close).toHaveBeenCalled();
  expect(closed.openWindow).toHaveBeenCalledWith(
    'https://app.test/money-manager/#/more/splitwise',
  );

  const app = { postMessage: vi.fn(), focus: vi.fn() };
  const open = load([app]);
  await open.fire('notificationclick', { notification });
  expect(app.postMessage).toHaveBeenCalledWith({ open: 'review' });
  expect(app.focus).toHaveBeenCalled();
  expect(open.openWindow).not.toHaveBeenCalled();
});
