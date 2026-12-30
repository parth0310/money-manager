// Runs in the background on the device, also while the app is closed. It is
// loaded by the service worker that vite-plugin-pwa creates.

self.addEventListener('push', (event) => {
  let waiting = 0;
  try {
    waiting = Number(event.data.json().waiting);
  } catch {
    // Every message must show something, or the iPhone stops all of them.
  }
  const body =
    waiting === 1
      ? '1 expense to review'
      : waiting > 1
        ? `${waiting} expenses to review`
        : 'Expenses to review';
  event.waitUntil(
    self.registration.showNotification('Splitwise', {
      body,
      icon: 'icon-192.png',
      // A new message replaces the old one.
      tag: 'review',
    }),
  );
});

async function openReview() {
  const windows = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  });
  const [open] = windows;
  if (!open) {
    await self.clients.openWindow(`${self.registration.scope}#/more/splitwise`);
    return;
  }
  // The app changes the screen itself, without loading everything again.
  open.postMessage({ open: 'review' });
  await open.focus();
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openReview());
});
