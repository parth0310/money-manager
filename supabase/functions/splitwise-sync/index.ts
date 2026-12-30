// The entry point on the Supabase server. Everything else is in handler.ts.
import { handleSync } from './handler.ts';

declare const Deno: {
  env: { get: (name: string) => string | undefined };
  serve: (handler: (request: Request) => Promise<Response>) => void;
};

function defaultKey(name: string): string {
  const keys = JSON.parse(Deno.env.get(name) ?? '{}') as Record<string, string>;
  const key = keys.default;
  if (!key) throw new Error(`${name} has no default key`);
  return key;
}

const config = {
  supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
  publishableKey: defaultKey('SUPABASE_PUBLISHABLE_KEYS'),
  secretKey: defaultKey('SUPABASE_SECRET_KEYS'),
  splitwiseKey: Deno.env.get('SPLITWISE_API_KEY'),
  pushKey: Deno.env.get('PUSH_PRIVATE_KEY'),
  fetch,
  wait: (seconds: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, seconds * 1000)),
};

Deno.serve((request) => handleSync(request, config));
