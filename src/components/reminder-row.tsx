import Link from "next/link";
import { Check, Clock, Trash2 } from "lucide-react";
import type { Reminder } from "@/lib/queries";
import { deleteReminder, snoozeReminder, toggleReminder } from "@/actions/reminders";
import { formatDateTime, relative } from "@/lib/time";
import { ContactLinks } from "./contact-links";
import { cn } from "./ui";

/** One reminder: check-off, title, link to client/inquiry, due time, snooze & call buttons. */
export function ReminderRow({
  r,
  now,
  compact = false,
  showOwner = false,
}: {
  r: Reminder;
  now: string;
  compact?: boolean;
  showOwner?: boolean;
}) {
  const overdue = !r.done && r.due_at < now;
  const today = !r.done && r.due_at.slice(0, 10) === now.slice(0, 10);
  const phone = r.client_phone ?? r.inquiry_phone;
  const target = r.client_id
    ? { href: `/clients/${r.client_id}`, label: r.client_label ?? "Client" }
    : r.inquiry_id
      ? { href: `/inquiries/${r.inquiry_id}`, label: `Inquiry · ${r.inquiry_label ?? "#" + r.inquiry_id}` }
      : null;

  return (
    <li className={cn("group flex items-start gap-3 px-4 py-3 sm:px-5", !compact && "flex-wrap sm:flex-nowrap")}>
      <form action={toggleReminder.bind(null, r.id)} className="pt-0.5">
        <button
          type="submit"
          aria-label={r.done ? "Mark as not done" : "Mark as done"}
          title={r.done ? "Mark as not done" : "Mark as done"}
          className={cn(
            "grid size-6 place-items-center rounded-full border transition sm:size-5",
            r.done
              ? "border-emerald-500 bg-emerald-500 text-white"
              : "border-line-strong text-transparent hover:border-emerald-500 hover:text-emerald-500"
          )}
        >
          <Check className="size-3" strokeWidth={3} />
        </button>
      </form>

      <div className="min-w-0 flex-1">
        <p className={cn("text-sm", r.done ? "text-ink-3 line-through" : "font-medium")}>{r.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
          {target && (
            <Link href={target.href} className="truncate text-brand hover:underline">
              {target.label}
            </Link>
          )}
          <span
            title={formatDateTime(r.due_at)}
            className={cn(
              "inline-flex items-center gap-1",
              overdue ? "font-medium text-alert" : today ? "font-medium text-amber-700" : "text-ink-3"
            )}
          >
            <Clock className="size-3" aria-hidden />
            {r.done
              ? `done ${relative(r.done_at, now)}`
              : overdue
                ? `Overdue · ${relative(r.due_at, now)}`
                : compact
                  ? relative(r.due_at, now)
                  : formatDateTime(r.due_at)}
          </span>
          {showOwner && r.user_name && <span className="text-ink-3">· {r.user_name}</span>}
        </div>
      </div>

      <div className={cn("flex shrink-0 items-center gap-1", !compact && "basis-full justify-end sm:basis-auto")}>
        {!r.done && phone && <ContactLinks phone={phone} whatsapp={phone} size="sm" />}
        {!r.done && !compact && (
          <>
            <form action={snoozeReminder.bind(null, r.id, "1h")}>
              <button className="btn-ghost btn-sm" title="Remind me in 1 hour">+1h</button>
            </form>
            <form action={snoozeReminder.bind(null, r.id, "1d")}>
              <button className="btn-ghost btn-sm" title="Remind me tomorrow">Tomorrow</button>
            </form>
          </>
        )}
        {!compact && (
          <form action={deleteReminder.bind(null, r.id)}>
            <button className="btn-ghost btn-sm text-ink-3 hover:text-alert" aria-label="Delete reminder" title="Delete">
              <Trash2 className="size-3.5" />
            </button>
          </form>
        )}
      </div>
    </li>
  );
}
