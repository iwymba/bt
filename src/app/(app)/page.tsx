import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Bell, Inbox, PhoneCall } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { dashboardData } from "@/lib/queries";
import {
  BUSINESS_STATUSES,
  CALL_OUTCOMES,
  CONTACT_METHODS,
  INQUIRY_CHANNELS,
  INQUIRY_STATUSES,
  labelFor,
} from "@/lib/constants";
import { formatDateTime, relative } from "@/lib/time";
import { Avatar, Card, EmptyState, OptionBadge, PageSkeleton, Stat, cn } from "@/components/ui";
import { BarList, ColumnChart } from "@/components/charts";
import { ContactLinks } from "@/components/contact-links";
import { ReminderRow } from "@/components/reminder-row";

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const user = await requireUser();
  const d = await dashboardData(user.id);
  const hour = Number(d.now.slice(11, 13));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const pipeline = BUSINESS_STATUSES.map((s) => ({
    label: s.label,
    value: d.pipeline.find((p) => p.status === s.value)?.n ?? 0,
    href: `/clients?status=${s.value}`,
  }));
  const channels = d.channels.map((c) => ({
    label: labelFor(INQUIRY_CHANNELS, c.channel),
    value: c.n,
    href: `/inquiries?tab=all&channel=${c.channel}`,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[1.625rem] font-semibold tracking-tight sm:text-3xl">
            {greeting}, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {d.stats.my_overdue + d.stats.my_due > 0
              ? `You have ${d.stats.my_overdue + d.stats.my_due} follow-up${d.stats.my_overdue + d.stats.my_due === 1 ? "" : "s"} to do today.`
              : "You're all caught up for today."}
          </p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-0 sm:flex">
          <Link href="/inquiries/new" className="btn-secondary">Log inquiry</Link>
          <Link href="/clients/new" className="btn-primary">Add client</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          label="My follow-ups today"
          value={d.stats.my_due + d.stats.my_overdue}
          hint={d.stats.my_overdue ? `${d.stats.my_overdue} overdue from earlier days` : "Nothing overdue"}
          href="/reminders"
          tone="alert"
        />
        <Stat
          label="Open inquiries"
          value={d.stats.open_inquiries}
          hint={`${d.stats.unassigned} new & unassigned`}
          href="/inquiries"
        />
        <Stat label="Total clients" value={d.stats.clients} hint={`${d.stats.clients_month} added this month`} href="/clients" />
        <Stat label="Deals won this month" value={d.stats.won_month} hint={`${d.stats.activities_today} calls & notes logged today`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="My follow-ups"
          actions={<Link href="/reminders" className="text-xs font-medium text-brand hover:underline">View all</Link>}
          bodyClassName="p-0"
        >
          {d.myReminders.length ? (
            <ul className="divide-y divide-line">
              {d.myReminders.map((r) => (
                <ReminderRow key={r.id} r={r} now={d.now} compact />
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Bell className="size-5" />} title="No pending follow-ups">
              Reminders appear here when you log a “no answer” call or set a follow-up date.
            </EmptyState>
          )}
        </Card>

        <Card
          title="New inquiries"
          actions={<Link href="/inquiries?tab=new" className="text-xs font-medium text-brand hover:underline">Open queue</Link>}
          bodyClassName="p-0"
        >
          {d.newInquiries.length ? (
            <ul className="divide-y divide-line">
              {d.newInquiries.map((i) => (
                <li key={i.id}>
                  <Link href={`/inquiries/${i.id}`} className="block px-5 py-3 hover:bg-page">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{i.name ?? i.phone ?? i.email}</span>
                      <OptionBadge list={INQUIRY_CHANNELS} value={i.channel} />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-2">{i.interest ?? i.message}</p>
                    <p className="mt-0.5 text-[11px] text-ink-3">{relative(i.created_at, d.now)} · unassigned</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Inbox className="size-5" />} title="Inbox zero">Every inquiry has an owner.</EmptyState>
          )}
        </Card>
      </div>

      {d.myInquiries.length > 0 && (
        <Card title="Inquiries assigned to me" bodyClassName="p-0">
          <ul className="grid divide-y divide-line md:grid-cols-2 md:divide-y-0">
            {d.myInquiries.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-5 py-3 md:border-b md:border-line md:odd:border-r">
                <div className="min-w-0 flex-1">
                  <Link href={`/inquiries/${i.id}`} className="block truncate text-sm font-medium hover:underline">
                    {i.name ?? i.phone} {i.interest && <span className="font-normal text-ink-2">· {i.interest}</span>}
                  </Link>
                  <div className="mt-1 flex items-center gap-2">
                    <OptionBadge list={INQUIRY_STATUSES} value={i.status} />
                    {i.due_at && (
                      <span className={cn("text-[11px]", i.due_at < d.now ? "font-medium text-alert" : "text-ink-3")}>
                        due {relative(i.due_at, d.now)}
                      </span>
                    )}
                  </div>
                </div>
                <ContactLinks phone={i.phone} email={i.email} size="sm" />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Client pipeline" actions={<span className="text-xs text-ink-3">Clients by business status</span>}>
          <BarList data={pipeline} emptyText="Add your first client to see the pipeline" />
        </Card>
        <div className="grid gap-6">
          <Card title="Team activity" actions={<span className="text-xs text-ink-3">Calls & notes logged · last 14 days</span>}>
            <ColumnChart data={d.activity14} label="Activities logged per day" />
          </Card>
          <Card title="Inquiries by channel" actions={<span className="text-xs text-ink-3">Last 30 days</span>}>
            <BarList data={channels} emptyText="No inquiries in the last 30 days" />
          </Card>
        </div>
      </div>

      <Card title="Recent activity" bodyClassName="p-0">
        {d.recent.length ? (
          <ul className="divide-y divide-line">
            {d.recent.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                <Avatar name={a.user_name} size="sm" />
                <div className="min-w-0 flex-1 text-sm">
                  <p>
                    <span className="font-medium">{a.user_name ?? "Someone"}</span>{" "}
                    <span className="text-ink-2">
                      {a.method === "note" ? "updated" : `${labelFor(CONTACT_METHODS, a.method).toLowerCase()} ·`}
                    </span>{" "}
                    <Link className="font-medium hover:underline" href={`/clients/${a.client_id}`}>{a.client_label ?? "client"}</Link>
                    {a.outcome && <span className="text-ink-2"> — {labelFor(CALL_OUTCOMES, a.outcome)}</span>}
                    {a.status_to && <span className="text-ink-2"> → {labelFor(BUSINESS_STATUSES, a.status_to)}</span>}
                  </p>
                  {a.notes && <p className="mt-0.5 line-clamp-1 text-ink-2">{a.notes}</p>}
                </div>
                <time className="shrink-0 text-xs text-ink-3" title={formatDateTime(a.created_at)}>{relative(a.created_at, d.now)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<PhoneCall className="size-5" />} title="No activity yet">
            <Link href="/clients/new" className="inline-flex items-center gap-1 text-brand">Add a client and log your first call <ArrowRight className="size-3.5" /></Link>
          </EmptyState>
        )}
      </Card>
    </div>
  );
}
