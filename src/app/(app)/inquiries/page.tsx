import Link from "next/link";
import Form from "next/form";
import { Suspense } from "react";
import { Inbox, Plus, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { type Inquiry, inquiryTabCounts, listInquiries, listUsers } from "@/lib/queries";
import { INQUIRY_CHANNELS, INQUIRY_STATUSES, PRIORITIES } from "@/lib/constants";
import { formatDateTime, nowLocal, relative } from "@/lib/time";
import { takeInquiry } from "@/actions/inquiries";
import { Avatar, EmptyState, OptionBadge, PageHeader, Pagination, TableSkeleton, cn } from "@/components/ui";
import { ContactLinks } from "@/components/contact-links";
import { AutoSubmitSelect } from "@/components/filters";

export const metadata = { title: "Inquiries" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const TABS = [
  { key: "open", label: "Open" },
  { key: "new", label: "New · unassigned" },
  { key: "mine", label: "Assigned to me" },
  { key: "converted", label: "Converted" },
  { key: "closed", label: "Closed" },
  { key: "all", label: "All" },
] as const;

export default function InquiriesPage({ searchParams }: PageProps<"/inquiries">) {
  return (
    <>
      <PageHeader
        title="Inquiries"
        description="Product inquiries from WhatsApp, calls, email and the website. Assign each one to an employee to follow up."
        actions={
          <Link href="/inquiries/new" className="btn-primary">
            <Plus className="size-4" /> Log inquiry
          </Link>
        }
      />
      <Suspense fallback={<TableSkeleton />}>
        <InquiryTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function InquiryTable({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const f = {
    tab: one(sp.tab) || "open",
    q: one(sp.q),
    channel: one(sp.channel),
    assigned: one(sp.assigned),
    page: Number(one(sp.page)) || 1,
  };
  const { rows, total, page, pages } = await listInquiries(f, me.id);
  const counts = await inquiryTabCounts(me.id);
  const users = await listUsers();
  const now = nowLocal();

  const href = (patch: Partial<typeof f>) => {
    const p = new URLSearchParams();
    const merged = { ...f, page: 1, ...patch };
    for (const [k, v] of Object.entries(merged)) {
      if (!v || (k === "page" && v === 1) || (k === "tab" && v === "open")) continue;
      p.set(k, String(v));
    }
    const s = p.toString();
    return `/inquiries${s ? `?${s}` : ""}`;
  };
  const filtered = Boolean(f.q || f.channel || f.assigned);

  return (
    <div className="card overflow-hidden">
      <nav className="scroll-row flex gap-1 overflow-x-auto border-b border-line px-2 pt-1 sm:px-3 sm:pt-2" aria-label="Inquiry views">
        {TABS.map((t) => {
          const n = counts[t.key === "all" ? "all_" : t.key] ?? 0;
          const active = f.tab === t.key;
          return (
            <Link
              key={t.key}
              href={href({ tab: t.key, q: f.q, channel: f.channel, assigned: f.assigned })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm transition",
                active ? "border-brand font-medium text-ink" : "border-transparent text-ink-2 hover:text-ink"
              )}
            >
              {t.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-px text-[11px] tabular-nums",
                  t.key === "new" && n > 0 ? "bg-alert text-white" : "bg-page text-ink-2"
                )}
              >
                {n}
              </span>
            </Link>
          );
        })}
      </nav>

      <Form action="/inquiries" className="grid grid-cols-2 gap-2 border-b border-line p-4 sm:flex sm:flex-wrap sm:items-center">
        {f.tab !== "open" && <input type="hidden" name="tab" value={f.tab} />}
        <div className="relative col-span-2 min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <input name="q" defaultValue={f.q} placeholder="Search number, name, what they asked…" className="input pl-9" aria-label="Search inquiries" />
        </div>
        <AutoSubmitSelect name="channel" defaultValue={f.channel} className="input sm:w-auto" aria-label="Channel">
          <option value="">All channels</option>
          {INQUIRY_CHANNELS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </AutoSubmitSelect>
        {f.tab !== "mine" && f.tab !== "new" && (
          <AutoSubmitSelect name="assigned" defaultValue={f.assigned} className="input sm:w-auto" aria-label="Assigned to">
            <option value="">Anyone</option>
            <option value="none">Unassigned</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </AutoSubmitSelect>
        )}
        <button className="btn-secondary">Search</button>
        {filtered && <Link href={href({ q: "", channel: "", assigned: "" })} className="btn-ghost">Clear</Link>}
      </Form>

      {rows.length === 0 ? (
        <EmptyState icon={<Inbox className="size-5" />} title={filtered ? "No inquiries match" : f.tab === "new" ? "No unassigned inquiries" : "Nothing here"}>
          {f.tab === "new" || f.tab === "open" ? (
            <>When a customer asks about a product, <Link href="/inquiries/new" className="text-brand">log the inquiry</Link> and assign it.</>
          ) : null}
        </EmptyState>
      ) : (
        <>
        <ul className="divide-y divide-line md:hidden">
          {rows.map((i) => <InquiryCard key={i.id} i={i} now={now} meId={me.id} />)}
        </ul>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="bg-page text-left text-xs text-ink-2">
              <tr>
                <th className="px-4 py-2.5 font-medium">From</th>
                <th className="px-4 py-2.5 font-medium">Asked about</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Assigned to</th>
                <th className="px-4 py-2.5 font-medium">Received</th>
                <th className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((i) => <InquiryRow key={i.id} i={i} now={now} meId={me.id} />)}
            </tbody>
          </table>
        </div>
        </>
      )}
      <Pagination page={page} pages={pages} total={total} makeHref={(p) => href({ page: p })} />
    </div>
  );
}

function InquiryCard({ i, now, meId }: { i: Inquiry; now: string; meId: number }) {
  const open = ["new", "assigned", "contacted", "qualified"].includes(i.status);
  const late = open && i.due_at && i.due_at < now && (i.status === "new" || i.status === "assigned");
  return (
    <li className={cn("relative px-4 py-3.5 active:bg-page", i.status === "new" && "bg-alert-soft/40")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/inquiries/${i.id}`} className="font-medium after:absolute after:inset-0">
            {i.name ?? i.phone ?? i.email}
          </Link>
          <p className="truncate text-xs text-ink-3">
            {[i.name && i.phone, i.company, relative(i.created_at, now)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <OptionBadge list={INQUIRY_STATUSES} value={i.status} />
      </div>
      <p className="mt-1.5 line-clamp-2 text-xs text-ink-2">
        {i.interest && <span className="font-medium text-ink">{i.interest}: </span>}
        {i.message}
      </p>
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <OptionBadge list={INQUIRY_CHANNELS} value={i.channel} />
          {i.assigned_name ? (
            <span className={cn("truncate", late ? "font-medium text-alert" : "text-ink-2")}>
              {late ? `${i.assigned_name} · not contacted` : i.assigned_name}
            </span>
          ) : null}
        </div>
        <div className="relative z-10 flex shrink-0 items-center gap-2">
          {!i.assigned_name && open ? (
            <form action={takeInquiry.bind(null, i.id)}>
              <button className="btn-primary btn-sm">Take it</button>
            </form>
          ) : open && i.assigned_to === meId ? (
            <ContactLinks phone={i.phone} email={i.email} size="sm" />
          ) : null}
        </div>
      </div>
    </li>
  );
}

function InquiryRow({ i, now, meId }: { i: Inquiry; now: string; meId: number }) {
  const open = ["new", "assigned", "contacted", "qualified"].includes(i.status);
  const late = open && i.due_at && i.due_at < now && (i.status === "new" || i.status === "assigned");
  return (
    <tr className={cn("hover:bg-page/60", i.status === "new" && "bg-alert-soft/40")}>
      <td className="px-4 py-3">
        <Link href={`/inquiries/${i.id}`} className="font-medium hover:text-brand">
          {i.name ?? i.phone ?? i.email}
        </Link>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-3">
          {i.name && i.phone && <span className="font-mono">{i.phone}</span>}
          {i.company && <span>· {i.company}</span>}
        </div>
      </td>
      <td className="max-w-80 px-4 py-3">
        <div className="flex items-center gap-1.5">
          <OptionBadge list={INQUIRY_CHANNELS} value={i.channel} />
          {i.priority === "high" && <OptionBadge list={PRIORITIES} value="high" />}
        </div>
        <p className="mt-1 line-clamp-1 text-xs text-ink-2">
          {i.interest && <span className="font-medium text-ink">{i.interest}: </span>}
          {i.message}
        </p>
      </td>
      <td className="px-4 py-3"><OptionBadge list={INQUIRY_STATUSES} value={i.status} /></td>
      <td className="px-4 py-3">
        {i.assigned_name ? (
          <div className="text-xs">
            <span className="flex items-center gap-2 text-ink-2"><Avatar name={i.assigned_name} size="sm" />{i.assigned_name}</span>
            {late && <p className="mt-0.5 font-medium text-alert">Not contacted · due {relative(i.due_at, now)}</p>}
          </div>
        ) : open ? (
          <form action={takeInquiry.bind(null, i.id)}>
            <button className="btn-secondary btn-sm">Take it</button>
          </form>
        ) : (
          <span className="text-xs text-ink-3">—</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-2" title={formatDateTime(i.created_at)}>
        {relative(i.created_at, now)}
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-1.5">
          {open && i.assigned_to === meId && <ContactLinks phone={i.phone} email={i.email} size="sm" />}
          <Link href={`/inquiries/${i.id}`} className="btn-ghost btn-sm">Open</Link>
        </div>
      </td>
    </tr>
  );
}
