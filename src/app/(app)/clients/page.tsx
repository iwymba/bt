import Link from "next/link";
import Form from "next/form";
import { Suspense } from "react";
import { Download, Plus, Search, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { type Client, listClients, listUsers } from "@/lib/queries";
import {
  BUSINESS_STATUSES,
  CALL_OUTCOMES,
  CONTACT_METHODS,
  PRIORITIES,
  labelFor,
} from "@/lib/constants";
import { formatDateTime, nowLocal, relative } from "@/lib/time";
import { Avatar, EmptyState, OptionBadge, PageHeader, Pagination, TableSkeleton, cn } from "@/components/ui";
import { ContactLinks } from "@/components/contact-links";
import { AutoSubmitSelect } from "@/components/filters";

export const metadata = { title: "Clients" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function ClientsPage({ searchParams }: PageProps<"/clients">) {
  return (
    <>
      <PageHeader
        title="Clients"
        description="Everyone you have called, messaged or met — with status, requirements and next follow-up."
        actions={
          <>
            <a href="/api/export/clients" className="btn-secondary">
              <Download className="size-4" /> Export CSV
            </a>
            <Link href="/clients/new" className="btn-primary">
              <Plus className="size-4" /> Add client
            </Link>
          </>
        }
      />
      <Suspense fallback={<TableSkeleton />}>
        <ClientTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ClientTable({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const f = {
    q: one(sp.q),
    status: one(sp.status),
    method: one(sp.method),
    priority: one(sp.priority),
    assigned: one(sp.assigned),
    followup: one(sp.followup),
    page: Number(one(sp.page)) || 1,
  };
  const { rows, total, page, pages } = await listClients(f, user.id);
  const users = await listUsers();
  const now = nowLocal();

  const href = (patch: Partial<typeof f>) => {
    const p = new URLSearchParams();
    const merged = { ...f, page: 1, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "page" && v === 1)) p.set(k, String(v));
    const s = p.toString();
    return `/clients${s ? `?${s}` : ""}`;
  };

  const chips = [
    { label: "All clients", patch: { assigned: "", followup: "" } },
    { label: "My clients", patch: { assigned: "me", followup: "" } },
    { label: "Overdue follow-ups", patch: { followup: "overdue", assigned: "" } },
    { label: "Due today", patch: { followup: "today", assigned: "" } },
    { label: "Next 7 days", patch: { followup: "week", assigned: "" } },
  ];
  const activeChip = chips.findIndex((c) => c.patch.assigned === f.assigned && c.patch.followup === f.followup);
  const filtered = Boolean(f.q || f.status || f.method || f.priority || f.assigned || f.followup);

  return (
    <div className="card overflow-hidden">
      <div className="space-y-3 border-b border-line p-4">
        <div className="scroll-row -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {chips.map((c, i) => (
            <Link
              key={c.label}
              href={href(c.patch)}
              className={cn(
                "flex min-h-9 shrink-0 items-center rounded-full px-3.5 text-xs font-medium ring-1 ring-inset transition sm:min-h-8",
                i === activeChip ? "bg-ink text-white ring-ink" : "bg-surface text-ink-2 ring-line-strong hover:text-ink"
              )}
            >
              {c.label}
            </Link>
          ))}
        </div>
        <Form action="/clients" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {f.assigned === "me" && <input type="hidden" name="assigned" value="me" />}
          {f.followup && <input type="hidden" name="followup" value={f.followup} />}
          <div className="relative col-span-2 min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <input
              name="q"
              defaultValue={f.q}
              placeholder="Search name, company, phone, location, requirement…"
              className="input pl-9"
              aria-label="Search clients"
            />
          </div>
          <AutoSubmitSelect name="status" defaultValue={f.status} className="input sm:w-auto" aria-label="Business status">
            <option value="">All statuses</option>
            {BUSINESS_STATUSES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </AutoSubmitSelect>
          <AutoSubmitSelect name="method" defaultValue={f.method} className="input sm:w-auto" aria-label="Reached by">
            <option value="">Any channel</option>
            {CONTACT_METHODS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </AutoSubmitSelect>
          <AutoSubmitSelect name="priority" defaultValue={f.priority} className="input sm:w-auto" aria-label="Priority">
            <option value="">Any priority</option>
            {PRIORITIES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </AutoSubmitSelect>
          {f.assigned !== "me" ? (
            <AutoSubmitSelect name="assigned" defaultValue={f.assigned} className="input sm:w-auto" aria-label="Assigned to">
              <option value="">Anyone</option>
              <option value="none">Unassigned</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </AutoSubmitSelect>
          ) : null}
          <button className="btn-secondary max-sm:col-span-2">Search</button>
          {filtered && <Link href="/clients" className="btn-ghost max-sm:col-span-2">Clear</Link>}
        </Form>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Users className="size-5" />} title={filtered ? "No clients match these filters" : "No clients yet"}>
          {filtered ? (
            <Link href="/clients" className="text-brand">Clear filters</Link>
          ) : (
            <Link href="/clients/new" className="text-brand">Add your first client</Link>
          )}
        </EmptyState>
      ) : (
        <>
        <ul className="divide-y divide-line md:hidden">
          {rows.map((c) => (
            <ClientCard key={c.id} c={c} now={now} />
          ))}
        </ul>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="bg-page text-left text-xs font-medium text-ink-2">
              <tr>
                <th className="px-4 py-2.5 font-medium">Client</th>
                <th className="px-4 py-2.5 font-medium">Contact</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Last contact</th>
                <th className="hidden px-4 py-2.5 font-medium xl:table-cell">Requirement</th>
                <th className="px-4 py-2.5 font-medium">Follow-up</th>
                <th className="px-4 py-2.5 font-medium">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((c) => (
                <ClientRow key={c.id} c={c} now={now} />
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
      <Pagination page={page} pages={pages} total={total} makeHref={(p) => href({ page: p })} />
    </div>
  );
}

function ClientCard({ c, now }: { c: Client; now: string }) {
  const overdue = c.follow_up_at && c.follow_up_at < now;
  const title = c.company_name ?? c.contact_name ?? c.phone ?? c.email ?? `Client #${c.id}`;
  const sub = [c.company_name && c.contact_name, c.location].filter(Boolean).join(" · ");
  return (
    <li className="relative px-4 py-3.5 active:bg-page">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/clients/${c.id}`} className="font-medium text-ink after:absolute after:inset-0">
            {title}
          </Link>
          {sub && <p className="truncate text-xs text-ink-3">{sub}</p>}
        </div>
        <OptionBadge list={BUSINESS_STATUSES} value={c.business_status} />
      </div>
      {c.requirements && <p className="mt-1.5 line-clamp-2 text-xs text-ink-2">{c.requirements}</p>}
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0 text-xs">
          {c.follow_up_at ? (
            <span className={cn(overdue ? "font-medium text-alert" : "text-ink-2")}>
              {overdue ? "Overdue · " : "Follow up "}
              {relative(c.follow_up_at, now)}
            </span>
          ) : (
            <span className="text-ink-3">{labelFor(CONTACT_METHODS, c.contact_method)}{c.last_outcome ? ` · ${labelFor(CALL_OUTCOMES, c.last_outcome)}` : ""}</span>
          )}
          {c.priority === "high" && <span className="ml-2 font-medium text-alert">High priority</span>}
        </div>
        <div className="relative z-10 shrink-0">
          <ContactLinks phone={c.phone} whatsapp={c.whatsapp} email={c.email} size="sm" />
        </div>
      </div>
    </li>
  );
}

function ClientRow({ c, now }: { c: Client; now: string }) {
  const overdue = c.follow_up_at && c.follow_up_at < now;
  const title = c.company_name ?? c.contact_name ?? c.phone ?? c.email ?? `Client #${c.id}`;
  return (
    <tr className="group hover:bg-page/60">
      <td className="max-w-64 px-4 py-3">
        <Link href={`/clients/${c.id}`} className="font-medium text-ink hover:text-brand">
          {title}
        </Link>
        <p className="truncate text-xs text-ink-3">
          {[c.company_name && c.contact_name, c.location].filter(Boolean).join(" · ") || " "}
        </p>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs tabular-nums text-ink-2">{c.phone ?? c.whatsapp ?? c.email}</span>
          <ContactLinks phone={c.phone} whatsapp={c.whatsapp} email={c.email} size="sm" />
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1.5">
          <OptionBadge list={BUSINESS_STATUSES} value={c.business_status} />
          {c.priority === "high" && <OptionBadge list={PRIORITIES} value="high" />}
        </div>
      </td>
      <td className="px-4 py-3 text-xs">
        <p className="text-ink">{labelFor(CONTACT_METHODS, c.contact_method)}</p>
        {c.last_outcome && <p className="text-ink-3">{labelFor(CALL_OUTCOMES, c.last_outcome)}</p>}
      </td>
      <td className="hidden max-w-72 px-4 py-3 xl:table-cell">
        <p className="line-clamp-2 text-xs text-ink-2">{c.requirements ?? "—"}</p>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-xs">
        {c.follow_up_at ? (
          <span title={formatDateTime(c.follow_up_at)} className={cn(overdue ? "font-medium text-alert" : "text-ink-2")}>
            {overdue ? "Overdue · " : ""}
            {relative(c.follow_up_at, now)}
          </span>
        ) : (
          <span className="text-ink-3">—</span>
        )}
        {c.next_action && <p className="max-w-40 truncate text-ink-3">{c.next_action}</p>}
      </td>
      <td className="px-4 py-3">
        {c.assigned_name ? (
          <span className="flex items-center gap-2 text-xs text-ink-2">
            <Avatar name={c.assigned_name} size="sm" /> <span className="hidden lg:inline">{c.assigned_name}</span>
          </span>
        ) : (
          <span className="text-xs text-ink-3">Unassigned</span>
        )}
      </td>
    </tr>
  );
}
