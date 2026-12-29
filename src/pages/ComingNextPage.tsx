import { Link } from 'react-router';

export function ComingNextPage({ title }: { title: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-3 pt-24">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="text-ink-muted">
        This screen comes next, once you are happy with the look of
        Transactions.
      </p>
      <Link
        to="/"
        className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong"
      >
        Back to Transactions
      </Link>
    </div>
  );
}
