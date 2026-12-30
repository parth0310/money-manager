import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FormError } from '../../components/FormError';
import { useToast } from '../../components/Toast';
import { useAction } from '../../data/useAction';
import {
  readPushState,
  turnOffPush,
  turnOnPush,
  type PushState,
} from '../../lib/push';
import { supabase } from '../../lib/supabase';

const KEY = ['push'];

const HELP: Partial<Record<PushState, string>> = {
  unsupported:
    'Not available here. On an iPhone, open Pfennig from the Home Screen.',
  blocked:
    'Notifications are blocked. Allow them for Pfennig in the settings of this device, then open this page again.',
};

/** The switch for this device only. */
export function Notifications() {
  const client = useQueryClient();
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: () => readPushState(supabase),
  });
  const { run, isBlocked, problem } = useAction();
  const showToast = useToast();
  if (!data || data.state === 'hidden') return null;
  const { state, key } = data;

  async function change(isOn: boolean) {
    await run(async () => {
      await (isOn ? turnOnPush(supabase, key) : turnOffPush(supabase));
      await client.refetchQueries({ queryKey: KEY });
      const now = client.getQueryData<typeof data>(KEY)?.state;
      if (now === 'on') showToast('Notifications are on');
      if (now === 'off' && !isOn) showToast('Notifications are off');
    });
  }

  return (
    <section
      aria-labelledby="notifications"
      className="space-y-2 border-t border-line pt-5"
    >
      <h2 id="notifications" className="px-1 font-semibold">
        Notifications
      </h2>
      <label className="flex min-h-11 items-center gap-3 px-1">
        <input
          type="checkbox"
          role="switch"
          checked={state === 'on'}
          disabled={isBlocked || state === 'unsupported' || state === 'blocked'}
          aria-describedby="notifications-help"
          className="size-6 shrink-0 accent-brand"
          onChange={(event) => {
            void change(event.target.checked);
          }}
        />
        Notify me on this device
      </label>
      <p id="notifications-help" className="px-1 text-sm text-ink-muted">
        {HELP[state] ??
          'When the automatic sync finds new expenses. The message shows only how many are waiting, never amounts or titles.'}
      </p>
      <FormError message={problem} />
    </section>
  );
}
