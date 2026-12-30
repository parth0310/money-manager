// Creates the key pair that signs notifications. The private half goes straight
// into the secrets of the Edge Functions. It is never shown, and the file that
// hands it over is deleted at once. See docs/notifications.md.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateVAPIDKeys } from 'web-push';

const { publicKey, privateKey } = generateVAPIDKeys();
// Only the current user can open this folder.
const folder = mkdtempSync(join(tmpdir(), 'pfennig-'));
let status: number | null;
try {
  const file = join(folder, 'key.env');
  writeFileSync(file, `PUSH_PRIVATE_KEY=${privateKey}\n`, { mode: 0o600 });
  ({ status } = spawnSync(
    'npx',
    ['supabase', 'secrets', 'set', '--remote', '--yes', '--env-file', file],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  ));
} finally {
  rmSync(folder, { recursive: true });
}
if (status !== 0) {
  console.error('The private key could not be saved.');
  process.exit(1);
}
console.log('The private key is saved. The public key is:');
console.log(publicKey);
