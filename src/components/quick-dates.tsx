"use client";

/** Quick-pick chips for a datetime-local input: "In 1 hour", "Tomorrow 10 AM", etc. */
function fmt(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function QuickDates({ onPick }: { onPick: (value: string) => void }) {
  const options: { label: string; make: () => Date }[] = [
    {
      label: "In 1 hour",
      make: () => {
        const d = new Date();
        d.setMinutes(0, 0, 0);
        d.setHours(d.getHours() + 1);
        return d;
      },
    },
    { label: "Tomorrow", make: () => at(1, 10) },
    { label: "In 3 days", make: () => at(3, 10) },
    { label: "Next week", make: () => at(7, 10) },
  ];
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          onClick={() => onPick(fmt(o.make()))}
          className="rounded-md bg-page px-2 py-0.5 text-[11px] font-medium text-ink-2 ring-1 ring-inset ring-line hover:text-ink"
        >
          {o.label}
        </button>
      ))}
      <button type="button" onClick={() => onPick("")} className="rounded-md px-2 py-0.5 text-[11px] text-ink-3 hover:text-ink">
        Clear
      </button>
    </div>
  );
}

function at(daysAhead: number, hour: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  return d;
}
