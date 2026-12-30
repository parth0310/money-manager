import { expect, test, type Page } from '@playwright/test';
import type { FakeSupabase } from '../src/test/fakeSupabase';
import {
  addSplitwise,
  expectToBeAccessible,
  expectToFitSmallPhone,
  startSignedIn,
} from './helpers';

const toggle = (page: Page) =>
  page.getByRole('switch', { name: 'Notify me on this device' });

function setUpServer(server: FakeSupabase) {
  addSplitwise(server);
  for (const row of server.rows('splitwise_connections')) {
    row.push_key = 'B'.repeat(87);
  }
}

/** Test browsers cannot reach a push service, so this one is pretended. */
async function pretendPush(page: Page, answer: 'granted' | 'denied') {
  await page.addInitScript((permission) => {
    const saved = 'pretend-push';
    const subscription = () => ({
      endpoint: 'https://web.push.apple.com/phone',
      toJSON: () => ({
        keys: { p256dh: 'A'.repeat(87), auth: 'C'.repeat(22) },
      }),
      unsubscribe: () => {
        localStorage.removeItem(saved);
        return Promise.resolve(true);
      },
    });
    const pushManager = {
      getSubscription: () =>
        Promise.resolve(localStorage.getItem(saved) ? subscription() : null),
      subscribe: (options: PushSubscriptionOptionsInit) => {
        if (!options.userVisibleOnly) throw new Error('Must be visible');
        localStorage.setItem(saved, 'yes');
        return Promise.resolve(subscription());
      },
    };
    const worker = Object.assign(new EventTarget(), {
      getRegistration: () => Promise.resolve({ pushManager }),
    });
    Object.defineProperty(navigator, 'serviceWorker', { value: worker });
    const notification = {
      permission: 'default',
      requestPermission: () => {
        notification.permission = permission;
        return Promise.resolve(permission);
      },
    };
    Object.defineProperty(window, 'Notification', {
      value: notification,
    });
  }, answer);
}

test('turns notifications on and off for this device', async ({ page }) => {
  await pretendPush(page, 'granted');
  const server = await startSignedIn(page);
  setUpServer(server);
  await page.goto('./#/more/splitwise');
  await expect(toggle(page)).not.toBeChecked();
  await toggle(page).click();
  await expect(page.getByText('Notifications are on')).toBeVisible();
  await expect(toggle(page)).toBeChecked();
  expect(server.rows('push_devices')).toMatchObject([
    { endpoint: 'https://web.push.apple.com/phone', p256dh: 'A'.repeat(87) },
  ]);
  await page.reload();
  await expect(toggle(page)).toBeChecked();

  // The server forgot this device, so the switch must not say "on".
  const devices = server.rows('push_devices').splice(0);
  await page.reload();
  await expect(toggle(page)).not.toBeChecked();
  server.rows('push_devices').push(...devices);
  await page.reload();

  await toggle(page).click();
  await expect(page.getByText('Notifications are off')).toBeVisible();
  await expect(toggle(page)).not.toBeChecked();
  expect(server.rows('push_devices')).toEqual([]);
});

test('signing out removes the device from the push service', async ({
  page,
}) => {
  await pretendPush(page, 'granted');
  setUpServer(await startSignedIn(page));
  await page.goto('./#/more/splitwise');
  await toggle(page).click();
  await expect(toggle(page)).toBeChecked();
  await page.goto('./#/more/account');
  await page.getByRole('button', { name: 'Sign out on this device' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('pretend-push')))
    .toBeNull();
});

test('explains what to do when notifications are refused', async ({ page }) => {
  await pretendPush(page, 'denied');
  const server = await startSignedIn(page);
  setUpServer(server);
  await page.goto('./#/more/splitwise');
  await toggle(page).click();
  await expect(page.getByText('Notifications are blocked')).toBeVisible();
  await expect(toggle(page)).toBeDisabled();
  expect(server.rows('push_devices')).toEqual([]);
});

test('says so where notifications are not possible', async ({ page }) => {
  setUpServer(await startSignedIn(page));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./#/more/splitwise');
  await expect(page.getByText('from the Home Screen')).toBeVisible();
  await expect(toggle(page)).toBeDisabled();
  await expectToFitSmallPhone(page, 'Splitwise');
  await expectToBeAccessible(page, 'light', 'Splitwise');
  await expectToBeAccessible(page, 'dark', 'Splitwise');
});

test('is hidden until the server is set up', async ({ page }) => {
  addSplitwise(await startSignedIn(page));
  await page.goto('./#/more/splitwise');
  await expect(page.getByText('To review')).toBeVisible();
  await expect(toggle(page)).toHaveCount(0);
});

test('a tapped notification opens the review list', async ({ page }) => {
  await pretendPush(page, 'granted');
  setUpServer(await startSignedIn(page));
  await page.goto('./#/stats');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stats');
  await page.evaluate(() => {
    navigator.serviceWorker.dispatchEvent(
      new MessageEvent('message', { data: { open: 'review' } }),
    );
  });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Splitwise');
});
