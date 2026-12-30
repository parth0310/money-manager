# Notifications

After the automatic sync, Pfennig can tell a device how many Splitwise expenses wait for a review. The message holds only the number, never amounts or titles.

## Switch them on

1. On the iPhone, open Pfennig from the Home Screen. It does not work in Safari itself. iOS 16.4 or later is needed.
2. Open **More**, then **Splitwise**.
3. Switch on **Notify me on this device** and allow notifications.

The switch is for one device. Signing out switches it off.

If it says that notifications are blocked: open **Settings** on the iPhone, then **Notifications**, then **Pfennig**, and allow them.

## Set up the server, once

1. Run `node scripts/create-push-key.ts`. It saves the private key as the Edge Function secret `PUSH_PRIVATE_KEY` and shows the public key.
2. Save the public key in the column `push_key` of the one row in `splitwise_connections`.

The switch is hidden while `push_key` is empty. After creating a new pair, delete all rows in `push_devices`, and switch notifications on again on every device.
