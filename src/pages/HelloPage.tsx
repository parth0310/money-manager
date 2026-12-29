export function HelloPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <h1 className="text-4xl font-bold">Hello</h1>
      <p className="text-lg text-ink-muted">
        Your money manager is online. Next step: the design.
      </p>
    </main>
  );
}
