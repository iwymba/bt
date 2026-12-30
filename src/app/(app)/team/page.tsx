import { Suspense } from "react";
import { requireManager } from "@/lib/auth";
import { listTeam } from "@/lib/queries";
import { ROLES } from "@/lib/constants";
import { formatDate } from "@/lib/time";
import { changeRole, resetPassword, toggleEmployee } from "@/actions/team";
import { Avatar, Badge, Card, OptionBadge, PageHeader, TableSkeleton, cn } from "@/components/ui";
import { BarList } from "@/components/charts";
import { AutoSubmitSelect, ConfirmButton } from "@/components/filters";
import { EmployeeForm, ResetPasswordForm } from "./forms";

export const metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <>
      <PageHeader title="Team" description="Who is working on what, and how follow-ups are going." />
      <Suspense fallback={<TableSkeleton />}>
        <Team />
      </Suspense>
    </>
  );
}

async function Team() {
  const me = await requireManager();
  const admin = me.role === "admin";
  const team = await listTeam();
  const active = team.filter((t) => t.active);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Calls & notes logged" actions={<span className="text-xs text-ink-3">Last 7 days</span>} className="lg:col-span-2">
          <BarList
            data={[...active].sort((a, b) => b.activities_7d - a.activities_7d).map((t) => ({ label: t.name, value: t.activities_7d }))}
            emptyText="No team members yet"
          />
        </Card>
        {admin ? (
          <Card title="Add team member" className="lg:row-span-2">
            <EmployeeForm />
          </Card>
        ) : (
          <Card title="Managing the team">
            <p className="text-sm text-ink-2">Only admins can add people, change roles or reset passwords.</p>
          </Card>
        )}
      </div>

      <ul className="card divide-y divide-line overflow-hidden md:hidden">
        {team.map((t) => (
          <li key={t.id} className={cn("p-4", !t.active && "bg-page/60")}>
            <div className="flex items-center gap-3">
              <Avatar name={t.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {t.name} {t.id === me.id && <span className="text-xs font-normal text-ink-3">(you)</span>}
                </p>
                <p className="truncate text-xs text-ink-3">{t.email}</p>
              </div>
              {!t.active ? <Badge>Deactivated</Badge> : <OptionBadge list={ROLES} value={t.role} />}
            </div>
            <dl className="mt-3 grid grid-cols-4 gap-2 rounded-lg bg-page p-2 text-center">
              {[
                ["Clients", t.clients],
                ["Won", t.won],
                ["Inquiries", t.open_inquiries],
                ["Overdue", t.overdue],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] text-ink-3">{k}</dt>
                  <dd className={cn("text-sm font-semibold tabular-nums", k === "Overdue" && Number(v) > 0 && "text-alert")}>{v}</dd>
                </div>
              ))}
            </dl>
            {admin && t.id !== me.id && (
              <div className="mt-3 space-y-2">
                <div className="flex gap-2">
                  <form action={changeRole.bind(null, t.id)} className="flex-1">
                    <AutoSubmitSelect name="role" defaultValue={t.role} className="input" aria-label={`Role for ${t.name}`}>
                      {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </AutoSubmitSelect>
                  </form>
                  <form action={toggleEmployee.bind(null, t.id)}>
                    <ConfirmButton
                      message={t.active ? `Deactivate ${t.name}? They will no longer be able to sign in.` : `Reactivate ${t.name}?`}
                      className={t.active ? "btn-ghost text-alert" : "btn-secondary"}
                    >
                      {t.active ? "Deactivate" : "Reactivate"}
                    </ConfirmButton>
                  </form>
                </div>
                <ResetPasswordForm action={resetPassword.bind(null, t.id)} />
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-page text-left text-xs text-ink-2">
              <tr>
                <th className="px-4 py-2.5 font-medium">Member</th>
                <th className="px-4 py-2.5 font-medium">Role</th>
                <th className="px-4 py-2.5 text-right font-medium">Clients</th>
                <th className="px-4 py-2.5 text-right font-medium">Won</th>
                <th className="px-4 py-2.5 text-right font-medium">Open inquiries</th>
                <th className="px-4 py-2.5 text-right font-medium">Overdue reminders</th>
                {admin && <th className="px-4 py-2.5 font-medium">Reset password</th>}
                {admin && <th className="px-4 py-2.5"><span className="sr-only">Status</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {team.map((t) => (
                <tr key={t.id} className={cn(!t.active && "bg-page/60 text-ink-3")}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={t.name} />
                      <div>
                        <p className="font-medium text-ink">
                          {t.name} {t.id === me.id && <span className="text-xs font-normal text-ink-3">(you)</span>}
                          {!t.active && <Badge className="ml-2">Deactivated</Badge>}
                        </p>
                        <p className="text-xs text-ink-3">{t.email}{t.phone ? ` · ${t.phone}` : ""} · since {formatDate(t.created_at)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {admin && t.id !== me.id ? (
                      <form action={changeRole.bind(null, t.id)}>
                        <AutoSubmitSelect name="role" defaultValue={t.role} className="input h-8 w-auto py-0 text-xs" aria-label={`Role for ${t.name}`}>
                          {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                        </AutoSubmitSelect>
                      </form>
                    ) : (
                      <OptionBadge list={ROLES} value={t.role} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{t.clients}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{t.won}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{t.open_inquiries}</td>
                  <td className={cn("px-4 py-3 text-right tabular-nums", t.overdue > 0 && "font-semibold text-alert")}>{t.overdue}</td>
                  {admin && (
                    <td className="px-4 py-3">
                      <ResetPasswordForm action={resetPassword.bind(null, t.id)} />
                    </td>
                  )}
                  {admin && (
                    <td className="px-4 py-3 text-right">
                      {t.id !== me.id && (
                        <form action={toggleEmployee.bind(null, t.id)}>
                          <ConfirmButton
                            message={t.active ? `Deactivate ${t.name}? They will no longer be able to sign in.` : `Reactivate ${t.name}?`}
                            className={cn("btn-sm", t.active ? "btn-ghost text-alert" : "btn-secondary")}
                          >
                            {t.active ? "Deactivate" : "Reactivate"}
                          </ConfirmButton>
                        </form>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
