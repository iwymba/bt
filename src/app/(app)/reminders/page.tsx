import Link from "next/link";
import { Suspense } from "react";
import { BellOff } from "lucide-react";
import { isManager, requireUser } from "@/lib/auth";
import { listReminders, listUsers, reminderCounts } from "@/lib/queries";
import { nowLocal } from "@/lib/time";
import { Card, EmptyState, PageHeader, TableSkeleton, cn } from "@/components/ui";
import { ReminderRow } from "@/components/reminder-row";
import { ReminderForm } from "@/components/reminder-form";

export const metadata = { title: "Reminders" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function RemindersPage({ searchParams }: PageProps<"/reminders">) {
  return (
    <>
      <PageHeader
        title="Reminders"
        description="Call-backs and follow-ups. “No answer” calls land here automatically so nobody is forgotten."
      />
      <Suspense fallback={<TableSkeleton />}>
        <Reminders searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Reminders({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const manager = isManager(me);
  const everyone = manager && one(sp.who) === "all";
  const counts = await reminderCounts(me.id);
  const scope = one(sp.scope) || (counts.overdue > 0 ? "overdue" : "today");
  const rows = await listReminders({ userId: everyone ? undefined : me.id, scope });
  const now = nowLocal();

  const tabs = [
    { key: "overdue", label: "Overdue", n: counts.overdue, alert: true },
    { key: "today", label: "Today", n: counts.today },
    { key: "upcoming", label: "Upcoming", n: counts.upcoming },
    { key: "done", label: "Done" },
  ];
  const href = (patch: { scope?: string; who?: string }) => {
    const p = new URLSearchParams();
    const s = patch.scope ?? scope;
    const w = patch.who ?? (everyone ? "all" : "");
    p.set("scope", s);
    if (w) p.set("who", w);
    return `/reminders?${p}`;
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="card overflow-hidden lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 pt-2">
          <nav className="scroll-row -mx-3 flex w-[calc(100%+1.5rem)] gap-1 overflow-x-auto px-3 sm:mx-0 sm:w-auto sm:px-0" aria-label="Reminder views">
            {tabs.map((t) => (
              <Link
                key={t.key}
                href={href({ scope: t.key })}
                aria-current={scope === t.key ? "page" : undefined}
                className={cn(
                  "-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm",
                  scope === t.key ? "border-brand font-medium text-ink" : "border-transparent text-ink-2 hover:text-ink"
                )}
              >
                {t.label}
                {t.n !== undefined && (
                  <span className={cn("rounded-full px-1.5 py-px text-[11px] tabular-nums", t.alert && t.n > 0 ? "bg-alert text-white" : "bg-page text-ink-2")}>
                    {t.n}
                  </span>
                )}
              </Link>
            ))}
          </nav>
          {manager && (
            <div className="mb-2 flex rounded-lg bg-page p-0.5 text-xs">
              {[{ k: "", l: "Mine" }, { k: "all", l: "Everyone" }].map((o) => (
                <Link
                  key={o.l}
                  href={href({ who: o.k })}
                  className={cn("rounded-md px-3 py-1.5 sm:px-2.5 sm:py-1", (everyone ? "all" : "") === o.k ? "bg-surface font-medium shadow-sm" : "text-ink-2")}
                >
                  {o.l}
                </Link>
              ))}
            </div>
          )}
        </div>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((r) => <ReminderRow key={r.id} r={r} now={now} showOwner={everyone} />)}
          </ul>
        ) : (
          <EmptyState icon={<BellOff className="size-5" />} title={scope === "overdue" ? "Nothing overdue" : scope === "done" ? "Nothing completed yet" : "No reminders here"}>
            {scope === "overdue" ? "Great job — you’re on top of your follow-ups." : null}
          </EmptyState>
        )}
        {everyone && <p className="border-t border-line px-5 py-2 text-xs text-ink-3">Counts in the tabs are your own reminders; the list shows the whole team.</p>}
      </div>

      <Card title="New reminder" className="self-start">
        <ReminderForm users={manager ? await listUsers() : undefined} meId={me.id} compact />
      </Card>
    </div>
  );
}
