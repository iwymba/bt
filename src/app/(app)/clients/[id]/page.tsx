import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CalendarClock, Inbox, MapPin, Pencil, Trash2 } from "lucide-react";
import { isManager, requireUser } from "@/lib/auth";
import { getClient, getClientActivities, listUsers, remindersFor } from "@/lib/queries";
import {
  BUSINESS_STATUSES,
  CALL_OUTCOMES,
  CLIENT_SOURCES,
  CONTACT_METHODS,
  PRIORITIES,
  labelFor,
} from "@/lib/constants";
import { formatDate, formatDateTime, nowLocal, relative } from "@/lib/time";
import { deleteClient, logActivity, quickStatus } from "@/actions/clients";
import { Avatar, Badge, Card, OptionBadge, PageSkeleton, cn } from "@/components/ui";
import { ContactLinks } from "@/components/contact-links";
import { ReminderRow } from "@/components/reminder-row";
import { ReminderForm } from "@/components/reminder-form";
import { ConfirmButton } from "@/components/filters";
import { ActivityForm } from "./activity-form";

export default function ClientPage({ params }: PageProps<"/clients/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ClientDetail params={params} />
    </Suspense>
  );
}

async function ClientDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const c = await getClient(Number(id));
  if (!c) notFound();
  const activities = await getClientActivities(c.id);
  const reminders = await remindersFor("client", c.id);
  const users = await listUsers();
  const now = nowLocal();
  const title = c.company_name ?? c.contact_name ?? c.phone ?? c.email ?? `Client #${c.id}`;
  const subtitle = [c.company_name && c.contact_name, c.location].filter(Boolean);
  const overdue = c.follow_up_at && c.follow_up_at < now;
  const waGreeting = `Hello${c.contact_name ? " " + c.contact_name : ""}, `;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/clients" className="mb-1 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">← Clients</Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[1.625rem] font-semibold tracking-tight break-words sm:text-3xl">{title}</h1>
              <OptionBadge list={BUSINESS_STATUSES} value={c.business_status} />
              {c.priority !== "medium" && <OptionBadge list={PRIORITIES} value={c.priority} />}
            </div>
            {subtitle.length > 0 && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2">
                {c.location && <MapPin className="size-3.5" />} {subtitle.join(" · ")}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ContactLinks phone={c.phone} whatsapp={c.whatsapp} email={c.email} waText={waGreeting} />
            <Link href={`/clients/${c.id}/edit`} className="btn-secondary"><Pencil className="size-4" /> Edit</Link>
            {isManager(me) && (
              <form action={deleteClient.bind(null, c.id)}>
                <ConfirmButton message={`Delete ${title} and all its history? This cannot be undone.`} className="btn-danger" aria-label="Delete client">
                  <Trash2 className="size-4" />
                </ConfirmButton>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Next step banner */}
      {(c.next_action || c.follow_up_at) && (
        <div className={cn(
          "flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3",
          overdue ? "border-alert/20 bg-alert-soft" : "border-brand/20 bg-brand-soft"
        )}>
          <CalendarClock className={cn("size-5", overdue ? "text-alert" : "text-brand")} />
          <div className="min-w-0 flex-1 text-sm">
            <span className="font-medium">Next step:</span>{" "} {c.next_action ?? "Follow up"}
            {c.follow_up_at && (
              <span className={cn("block sm:ml-2 sm:inline", overdue ? "font-medium text-alert" : "text-ink-2")}>
                <span className="hidden sm:inline">· </span>{formatDateTime(c.follow_up_at)} ({overdue ? "overdue " : ""}{relative(c.follow_up_at, now)})
              </span>
            )}
          </div>
          {c.assigned_name && <span className="text-xs text-ink-2">Owner: {c.assigned_name}</span>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Log a call or update">
            <ActivityForm action={logActivity.bind(null, c.id)} defaultMethod={c.contact_method === "in_person" ? "phone" : c.contact_method} />
          </Card>

          <Card title={`History (${activities.length})`} bodyClassName="p-0">
            {activities.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-3">No calls or notes yet.</p>
            ) : (
              <ol className="relative px-5 py-4">
                {activities.map((a, i) => (
                  <li key={a.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < activities.length - 1 && <span aria-hidden className="absolute left-3 top-7 bottom-0 w-px bg-line" />}
                    <Avatar name={a.user_name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <span className="font-medium">{a.user_name ?? "Someone"}</span>
                        <span className="text-ink-3">
                          {a.method === "note" ? "added a note" : `· ${labelFor(CONTACT_METHODS, a.method)}`}
                        </span>
                        {a.outcome && <OptionBadge list={CALL_OUTCOMES} value={a.outcome} />}
                        {a.status_to && (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-2">
                            status → <OptionBadge list={BUSINESS_STATUSES} value={a.status_to} />
                          </span>
                        )}
                      </div>
                      {a.notes && <p className="mt-1 whitespace-pre-line text-sm text-ink-2">{a.notes}</p>}
                      <time className="mt-1 block text-xs text-ink-3" title={formatDateTime(a.created_at)}>
                        {formatDateTime(a.created_at)} · {relative(a.created_at, now)}
                      </time>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Details" bodyClassName="p-0">
            <dl className="divide-y divide-line text-sm">
              <Row label="Mobile" value={c.phone && <span className="font-mono">{c.phone}</span>} />
              <Row label="WhatsApp" value={c.whatsapp && <span className="font-mono">{c.whatsapp}</span>} />
              <Row label="Email" value={c.email && <a className="text-brand hover:underline" href={`mailto:${c.email}`}>{c.email}</a>} />
              <Row label="Client name" value={c.contact_name} />
              <Row label="Company" value={c.company_name} />
              <Row label="Location" value={c.location} />
              <Row label="Industry" value={c.industry} />
              <Row label="Reached via" value={labelFor(CONTACT_METHODS, c.contact_method)} />
              <Row label="Last outcome" value={c.last_outcome && <OptionBadge list={CALL_OUTCOMES} value={c.last_outcome} />} />
              <Row label="Source" value={
                c.inquiry_id ? (
                  <Link href={`/inquiries/${c.inquiry_id}`} className="inline-flex items-center gap-1 text-brand hover:underline">
                    <Inbox className="size-3.5" /> Inquiry #{c.inquiry_id}
                  </Link>
                ) : labelFor(CLIENT_SOURCES, c.source)
              } />
              <Row label="Owner" value={c.assigned_name} />
              <Row label="Added" value={`${formatDate(c.created_at)}${c.created_name ? ` by ${c.created_name}` : ""}`} />
            </dl>
          </Card>

          <Card title="Requirements">
            {c.requirements ? (
              <p className="whitespace-pre-line text-sm leading-relaxed">{c.requirements}</p>
            ) : (
              <p className="text-sm text-ink-3">Not recorded yet. <Link className="text-brand" href={`/clients/${c.id}/edit`}>Add requirements</Link></p>
            )}
          </Card>

          <Card title="Move to status">
            <div className="flex flex-wrap gap-1.5">
              {BUSINESS_STATUSES.map((s) => (
                <form key={s.value} action={quickStatus.bind(null, c.id, s.value)}>
                  <button
                    disabled={s.value === c.business_status}
                    className={cn(
                      "rounded-full p-1 transition disabled:cursor-default sm:p-0",
                      s.value === c.business_status ? "ring-2 ring-ink ring-offset-1" : "opacity-70 hover:opacity-100"
                    )}
                    aria-label={`Set status to ${s.label}`}
                  >
                    <Badge tone={s.tone}>{s.label}</Badge>
                  </button>
                </form>
              ))}
            </div>
          </Card>

          <Card title="Reminders" bodyClassName="p-0">
            {reminders.length > 0 && (
              <ul className="divide-y divide-line border-b border-line">
                {reminders.map((r) => <ReminderRow key={r.id} r={r} now={now} compact showOwner />)}
              </ul>
            )}
            <div className="p-4 sm:p-5">
              <ReminderForm clientId={c.id} users={users} meId={me.id} defaultTitle={`Call ${title}`} compact />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3 px-4 py-2.5 sm:px-5">
      <dt className="w-24 shrink-0 text-ink-3 sm:w-28">{label}</dt>
      <dd className="min-w-0 flex-1 break-words">{value || <span className="text-ink-3">—</span>}</dd>
    </div>
  );
}
