interface SummaryProps {
  label: string;
  value: string;
  details?: { label: string; value: string }[];
}

/** One large number, with optional smaller numbers below it. */
export function Summary({ label, value, details = [] }: SummaryProps) {
  return (
    <dl className="grid grid-cols-2 gap-4 rounded-2xl bg-panel p-5 text-on-panel tabular-nums">
      <div className="col-span-2">
        <dt className="text-sm text-on-panel-muted">{label}</dt>
        <dd className="text-[2rem] leading-tight font-bold tracking-tight min-[360px]:text-4xl lg:text-[2rem]">
          {value}
        </dd>
      </div>
      {details.map((detail) => (
        <div key={detail.label} className="lg:col-span-2">
          <dt className="text-sm text-on-panel-muted">{detail.label}</dt>
          <dd className="font-semibold">{detail.value}</dd>
        </div>
      ))}
    </dl>
  );
}
