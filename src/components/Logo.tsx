export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
      <svg aria-hidden viewBox="0 0 32 32" className="size-8 text-brand">
        <circle cx="16" cy="16" r="14.5" fill="currentColor" />
        <circle
          cx="16"
          cy="16"
          r="11.5"
          fill="none"
          className="stroke-on-brand/50"
        />
        <path
          d="M13 23V10h4a4 4 0 0 1 0 8h-4"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-on-brand"
        />
      </svg>
      Pfennig
    </span>
  );
}
