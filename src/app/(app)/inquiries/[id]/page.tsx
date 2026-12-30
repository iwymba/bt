import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, Hand, RotateCcw, Trash2, UserPlus } from "lucide-react";
import { isManager, requireUser } from "@/lib/auth";
import { findClientsByPhone, getInquiry, getInquiryUpdates, listUsers, remindersFor } from "@/lib/queries";
import {
  BUSINESS_STATUSES,
  CALL_OUTCOMES,
  CONTACT_METHODS,
  INQUIRY_CHANNELS,
  INQUIRY_STATUSES,
  OPEN_INQUIRY_STATUSES,
  PRIORITIES,
  labelFor,
} from "@/lib/constants";
import { formatDateTime, nowLocal, relative } from "@/lib/time";
import { assignInquiry, convertInquiry, deleteInquiry, logInquiryContact, reopenInquiry, takeInquiry } from "@/actions/inquiries";
import { Avatar, Card, OptionBadge, PageSkeleton, cn } from "@/components/ui";
import { ContactLinks } from "@/components/contact-links";
import { ReminderRow } from "@/components/reminder-row";
import { ConfirmButton } from "@/components/filters";
import { AssignForm, ContactLogForm } from "./forms";

export default function InquiryPage({ params }: PageProps<"/inquiries/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InquiryDetail params={params} />
    </Suspense>
  );
}

const KIND_LABEL: Record<string, string> = {
  created: "logged this inquiry",
  assigned: "assigned it",
  contact: "contacted them",
  converted: "converted it",
  reopened: "reopened it",
};

async function InquiryDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const inq = await getInquiry(Number(id));
  if (!inq) notFound();
  const updates = await getInquiryUpdates(inq.id);
  const reminders = await remindersFor("inquiry", inq.id);
  const users = await listUsers();
  const matches = inq.client_id ? [] : await findClientsByPhone(inq.phone);
  const now = nowLocal();

  const open = OPEN_INQUIRY_STATUSES.includes(inq.status);
  const mine = inq.assigned_to === me.id;
  const title = inq.name ?? inq.company ?? inq.phone ?? inq.email ?? `Inquiry #${inq.id}`;
  const late = open && inq.due_at && inq.due_at < now && (inq.status === "new" || inq.status === "assigned");
  const waText = `Hello${inq.name ? " " + inq.name : ""}, thank you for contacting us${inq.interest ? ` about ${inq.interest.toLowerCase()}` : ""}. `;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/inquiries" className="mb-1 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">← Inquiries</Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[1.625rem] font-semibold tracking-tight break-words sm:text-3xl">{title}</h1>
              <OptionBadge list={INQUIRY_STATUSES} value={inq.status} />
              {inq.priority !== "medium" && <OptionBadge list={PRIORITIES} value={inq.priority} />}
            </div>
            <p className="mt-1 text-sm text-ink-2">
              Inquiry #{inq.id} · via {labelFor(INQUIRY_CHANNELS, inq.channel)} · received {formatDateTime(inq.created_at)}
              {inq.created_name && ` · logged by ${inq.created_name}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ContactLinks phone={inq.phone} email={inq.email} waText={waText} />
            {isManager(me) && (
              <form action={deleteInquiry.bind(null, inq.id)}>
                <ConfirmButton message="Delete this inquiry and its history?" className="btn-danger" aria-label="Delete inquiry">
                  <Trash2 className="size-4" />
                </ConfirmButton>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Call-to-action banner */}
      {open && !inq.assigned_to && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-alert/20 bg-alert-soft px-4 py-3">
          <UserPlus className="size-5 text-alert" />
          <p className="flex-1 text-sm"><span className="font-medium">Nobody is assigned yet.</span> Assign someone on the right, or take it yourself.</p>
          <form action={takeInquiry.bind(null, inq.id)}>
            <button className="btn-primary btn-sm"><Hand className="size-3.5" /> I’ll take it</button>
          </form>
        </div>
      )}
      {open && inq.assigned_to && (inq.status === "assigned" || late) && (
        <div className={cn("flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3", late ? "border-alert/20 bg-alert-soft" : "border-amber-200 bg-amber-50")}>
          <Avatar name={inq.assigned_name} />
          <p className="flex-1 text-sm">
            <span className="font-medium">{mine ? "You are" : `${inq.assigned_name} is`} assigned to contact this person</span>
            {inq.due_at && (
              <span className={cn(late ? "font-medium text-alert" : "text-ink-2")}>
                {" "}· {late ? "overdue" : "due"} {relative(inq.due_at, now)} ({formatDateTime(inq.due_at)})
              </span>
            )}
          </p>
          {mine && <ContactLinks phone={inq.phone} email={inq.email} size="sm" waText={waText} />}
        </div>
      )}
      {inq.status === "converted" && inq.client_id && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <CheckCircle2 className="size-5 text-emerald-600" />
          <p className="flex-1 text-sm font-medium">Converted to a client.</p>
          <Link href={`/clients/${inq.client_id}`} className="btn-secondary btn-sm">Open client <ArrowRight className="size-3.5" /></Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="What they asked">
            {inq.interest && <p className="mb-2 text-sm font-semibold">{inq.interest}</p>}
            <p className="whitespace-pre-line text-sm leading-relaxed">{inq.message}</p>
            <dl className="mt-4 grid gap-x-6 gap-y-2 border-t border-line pt-4 text-sm sm:grid-cols-2">
              <Info label="Phone / WhatsApp" value={inq.phone && <span className="font-mono">{inq.phone}</span>} />
              <Info label="Email" value={inq.email} />
              <Info label="Name" value={inq.name} />
              <Info label="Company" value={inq.company} />
            </dl>
          </Card>

          {open && (
            <Card title="Log contact">
              <ContactLogForm
                action={logInquiryContact.bind(null, inq.id)}
                defaultMethod={inq.channel === "whatsapp" ? "whatsapp" : inq.channel === "email" ? "email" : "phone"}
              />
            </Card>
          )}

          <Card title="Timeline" bodyClassName="p-0">
            <ol className="px-4 py-4 sm:px-5">
              {updates.map((u, i) => (
                <li key={u.id} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < updates.length - 1 && <span aria-hidden className="absolute left-3 top-7 bottom-0 w-px bg-line" />}
                  <Avatar name={u.user_name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <span className="font-medium">{u.user_name ?? "Someone"}</span>
                      <span className="text-ink-3">
                        {KIND_LABEL[u.kind] ?? u.kind}
                        {u.method && ` · ${labelFor(CONTACT_METHODS, u.method)}`}
                      </span>
                      {u.outcome && <OptionBadge list={CALL_OUTCOMES} value={u.outcome} />}
                    </div>
                    {u.notes && <p className="mt-1 whitespace-pre-line text-sm text-ink-2">{u.notes}</p>}
                    <time className="mt-1 block text-xs text-ink-3">{formatDateTime(u.created_at)} · {relative(u.created_at, now)}</time>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          {open && (
            <Card title="Assignment">
              {inq.assigned_name && (
                <div className="mb-4 flex items-center gap-3 rounded-lg bg-page p-3">
                  <Avatar name={inq.assigned_name} />
                  <div className="text-sm">
                    <p className="font-medium">{inq.assigned_name}</p>
                    <p className="text-xs text-ink-3">
                      {inq.assigned_by_name ? `by ${inq.assigned_by_name} · ` : ""}{relative(inq.assigned_at, now)}
                    </p>
                  </div>
                </div>
              )}
              <AssignForm action={assignInquiry.bind(null, inq.id)} users={users} current={inq.assigned_to} meId={me.id} />
            </Card>
          )}

          {open && (
            <Card title="Convert to client">
              <p className="mb-3 text-sm text-ink-2">
                When they’re a real lead, turn this into a client record. The message becomes their requirement and the history moves with them.
              </p>
              {matches.length > 0 && (
                <div className="mb-3 space-y-2">
                  <p className="text-xs font-medium text-amber-800">This number already belongs to:</p>
                  {matches.map((m) => (
                    <form key={m.id} action={convertInquiry.bind(null, inq.id)} className="flex items-center justify-between gap-2 rounded-lg border border-line p-2.5">
                      <input type="hidden" name="existing_client_id" value={m.id} />
                      <div className="min-w-0 text-sm">
                        <Link href={`/clients/${m.id}`} className="block truncate font-medium hover:underline">{m.company_name ?? m.contact_name ?? m.phone}</Link>
                        <span className="text-xs text-ink-3">{labelFor(BUSINESS_STATUSES, m.business_status)}</span>
                      </div>
                      <button className="btn-secondary btn-sm shrink-0">Link</button>
                    </form>
                  ))}
                </div>
              )}
              <form action={convertInquiry.bind(null, inq.id)}>
                <button className="btn-primary w-full"><UserPlus className="size-4" /> Create new client</button>
              </form>
            </Card>
          )}

          {!open && (
            <Card title="Inquiry closed">
              <p className="mb-3 text-sm text-ink-2">
                {inq.status === "converted" ? "This inquiry was converted to a client." : "This inquiry was closed."} Reopen it if the customer comes back.
              </p>
              <form action={reopenInquiry.bind(null, inq.id)}>
                <button className="btn-secondary w-full"><RotateCcw className="size-4" /> Reopen inquiry</button>
              </form>
            </Card>
          )}

          {reminders.length > 0 && (
            <Card title="Reminders" bodyClassName="p-0">
              <ul className="divide-y divide-line">
                {reminders.map((r) => <ReminderRow key={r.id} r={r} now={now} compact showOwner />)}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="mt-0.5 break-words">{value || <span className="text-ink-3">—</span>}</dd>
    </div>
  );
}
