/** A problem with the whole form, read out by screen readers. */
export function FormError({ message }: { message: string | undefined }) {
  return (
    <div role="alert">
      {message && (
        <p className="rounded-xl border border-expense px-3 py-2.5 font-medium text-expense">
          {message}
        </p>
      )}
    </div>
  );
}
