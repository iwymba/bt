/**
 * All timestamps are stored as local wall-clock strings in the company time zone
 * ("YYYY-MM-DDTHH:mm:ss"). This keeps <input type="datetime-local"> values,
 * SQL comparisons and display consistent without time-zone conversions.
 */
export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "Asia/Colombo";

export function nowLocal(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}

export function todayLocal(): string {
  return nowLocal().slice(0, 10);
}

/** Parse a stored local string as if it were UTC, for arithmetic only. */
function asUtc(local: string): number {
  const [d, t = "00:00:00"] = local.replace(" ", "T").split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [hh, mm, ss = 0] = t.split(":").map(Number);
  return Date.UTC(y, m - 1, day, hh, mm, ss || 0);
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 19);
}

export function addDays(local: string, days: number): string {
  return fromUtc(asUtc(local) + days * 86_400_000);
}

export function addHours(local: string, hours: number): string {
  return fromUtc(asUtc(local) + hours * 3_600_000);
}

/** Normalise a datetime-local input ("2026-12-30T14:00") to a stored value. */
export function fromInput(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${v}T09:00:00`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return `${v}:00`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(v)) return v;
  return null;
}

/** Value for a datetime-local input. */
export function toInput(local: string | null | undefined): string {
  return local ? local.slice(0, 16) : "";
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export function formatDate(local: string | null | undefined): string {
  if (!local) return "—";
  const [d] = local.split("T");
  const [y, m, day] = d.split("-").map(Number);
  return `${day} ${MONTHS[m - 1]} ${y}`;
}

export function formatDateTime(local: string | null | undefined): string {
  if (!local) return "—";
  const [, t = ""] = local.split("T");
  const [hh, mm] = t.split(":").map(Number);
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const ampm = hh < 12 ? "AM" : "PM";
  return `${formatDate(local)}, ${h12}:${String(mm).padStart(2, "0")} ${ampm}`;
}

/** "in 3h", "2d ago", "just now" relative to `now` (both local strings). */
export function relative(local: string | null | undefined, now: string): string {
  if (!local) return "";
  const diff = asUtc(local) - asUtc(now);
  const abs = Math.abs(diff);
  const min = Math.round(abs / 60_000);
  let label: string;
  if (min < 1) return "just now";
  if (min < 60) label = `${min}m`;
  else if (min < 60 * 24) label = `${Math.round(min / 60)}h`;
  else if (min < 60 * 24 * 30) label = `${Math.round(min / 1440)}d`;
  else label = `${Math.round(min / 43_200)}mo`;
  return diff >= 0 ? `in ${label}` : `${label} ago`;
}
