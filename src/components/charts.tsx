import Link from "next/link";

/**
 * Small, dependency-free charts following the dataviz method:
 * single series → one hue (series-1), thin marks with a 4px rounded data-end,
 * square at the baseline, value at the tip in text ink, hairline grid,
 * and a hover/focus tooltip on every mark. Row labels carry identity.
 */

export function BarList({
  data,
  emptyText = "No data yet",
  unit = "",
}: {
  data: { label: string; value: number; href?: string }[];
  emptyText?: string;
  unit?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length || data.every((d) => d.value === 0)) {
    return <p className="py-8 text-center text-sm text-ink-3">{emptyText}</p>;
  }
  return (
    <ul className="space-y-2.5" role="list">
      {data.map((d) => {
        const pct = (d.value / max) * 100;
        const row = (
          <div className="group relative grid grid-cols-[130px_1fr] items-center gap-3 rounded-md py-0.5 outline-none">
            <span className="truncate text-sm text-ink-2 group-hover:text-ink">{d.label}</span>
            <div className="flex items-center gap-2">
              <div className="relative h-2.5 flex-1">
                <div
                  className="h-full rounded-r-[4px] bg-series-1 transition-[filter] group-hover:brightness-90"
                  style={{ width: d.value ? `max(${pct}%, 4px)` : 0 }}
                />
              </div>
              <span className="w-8 text-right text-sm font-medium tabular-nums text-ink">{d.value}</span>
            </div>
            <span
              role="tooltip"
              className="pointer-events-none absolute -top-8 left-[130px] z-10 hidden rounded-md bg-ink px-2 py-1 text-xs whitespace-nowrap text-white shadow-lg group-hover:block group-focus-visible:block"
            >
              {d.label}: <b>{d.value}</b>{unit}
            </span>
          </div>
        );
        return (
          <li key={d.label}>
            {d.href ? (
              <Link href={d.href} className="block focus-visible:outline-2 focus-visible:outline-brand rounded-md">
                {row}
              </Link>
            ) : (
              <div tabIndex={0}>{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function niceMax(v: number) {
  if (v <= 4) return 4;
  const raw = v / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].find((s) => s * pow >= raw)! * pow;
  return step * 4;
}

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function ColumnChart({
  data,
  label,
}: {
  data: { day: string; n: number }[];
  label: string;
}) {
  const max = niceMax(Math.max(...data.map((d) => d.n), 0));
  const ticks = [0, max / 4, max / 2, (max * 3) / 4, max];
  const total = data.reduce((s, d) => s + d.n, 0);
  const lastIdx = data.length - 1;

  return (
    <figure aria-label={`${label}: ${total} in total`}>
      <div className="relative flex h-48 gap-2 pl-8">
        {/* grid + y ticks */}
        <div className="pointer-events-none absolute inset-0 left-8 flex flex-col-reverse justify-between">
          {ticks.map((t, i) => (
            <div key={t} className={i === 0 ? "border-t border-axis" : "border-t border-grid"}>
              <span className="absolute -left-8 w-6 -translate-y-1/2 text-right text-[11px] tabular-nums text-ink-3">{t}</span>
            </div>
          ))}
        </div>
        {/* columns */}
        <div className="relative z-[1] flex flex-1 items-end justify-between gap-1">
          {data.map((d, i) => {
            const h = (d.n / max) * 100;
            const date = new Date(`${d.day}T00:00:00Z`);
            return (
              <div key={d.day} tabIndex={0} className="group relative flex h-full flex-1 items-end justify-center outline-none">
                <div
                  className="w-full max-w-6 rounded-t-[4px] bg-series-1 transition-[filter] group-hover:brightness-90 group-focus-visible:brightness-90"
                  style={{ height: d.n ? `max(${h}%, 3px)` : 0 }}
                />
                {i === lastIdx && d.n > 0 && (
                  <span className="absolute text-xs font-medium text-ink" style={{ bottom: `calc(${h}% + 4px)` }}>{d.n}</span>
                )}
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full z-10 mb-1 hidden -translate-y-1 rounded-md bg-ink px-2 py-1 text-xs whitespace-nowrap text-white shadow-lg group-hover:block group-focus-visible:block"
                >
                  {DOW[date.getUTCDay()]} {date.getUTCDate()}: <b>{d.n}</b> logged
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {/* x labels: every other day to avoid collisions */}
      <div className="mt-2 flex justify-between gap-1 pl-8">
        {data.map((d, i) => {
          const date = new Date(`${d.day}T00:00:00Z`);
          return (
            <span key={d.day} className="flex-1 text-center text-[11px] text-ink-3">
              {i % 2 === lastIdx % 2 ? `${date.getUTCDate()}/${date.getUTCMonth() + 1}` : ""}
            </span>
          );
        })}
      </div>
      <figcaption className="sr-only">
        {data.map((d) => `${d.day}: ${d.n}`).join(", ")}
      </figcaption>
    </figure>
  );
}
