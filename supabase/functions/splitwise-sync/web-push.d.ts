// The library has no types of its own. These are the parts used here.
declare module 'web-push' {
  export function generateVAPIDKeys(): {
    publicKey: string;
    privateKey: string;
  };
  export function generateRequestDetails(
    device: { endpoint: string; keys: { p256dh: string; auth: string } },
    message: string,
    options: {
      vapidDetails: { subject: string; publicKey: string; privateKey: string };
      TTL: number;
      topic: string;
      contentEncoding: 'aes128gcm';
    },
  ): {
    endpoint: string;
    method: string;
    headers: Record<string, string | number>;
    body: Uint8Array<ArrayBuffer>;
  };
}
