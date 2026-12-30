// Creates the key pair that signs notifications. The private half goes straight
// into the secrets of the Edge Functions and is never shown or saved here.
// See docs/notifications.md.
import { spawnSync } from 'node:child_process';
import { generateVAPIDKeys } from 'web-push';

const { publicKey, privateKey } = generateVAPIDKeys();
const { status } = spawnSync(
  'npx',
  ['supabase', 'secrets', 'set', '--env-file', '/dev/stdin'],
  {
    input: `PUSH_PRIVATE_KEY=${privateKey}\n`,
    stdio: ['pipe', 'ignore', 'inherit'],
  },
);
if (status !== 0) {
  console.error('The private key could not be saved. Nothing was changed.');
  process.exit(1);
}
console.log('The private key is saved. The public key is:');
console.log(publicKey);
