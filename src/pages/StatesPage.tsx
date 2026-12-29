import { useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '../components/states';

type State = 'loading' | 'error' | 'empty';

/** Shows states that invented data never triggers. Removed in Phase 3. */
export function StatesPage() {
  const [state, setState] = useState<State>('loading');
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader title="Loading and error screens" backTo="/more" />
      <SegmentedControl
        label="State"
        options={[
          { value: 'loading', label: 'Loading' },
          { value: 'error', label: 'Error' },
          { value: 'empty', label: 'Empty' },
        ]}
        value={state}
        onChange={setState}
      />
      {state === 'loading' && <LoadingState />}
      {state === 'error' && (
        <ErrorState
          onRetry={() => {
            setState('loading');
          }}
        />
      )}
      {state === 'empty' && (
        <EmptyState title="No entries this month">
          Add an entry with the plus button.
        </EmptyState>
      )}
    </div>
  );
}
