"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { CALL_OUTCOMES, CONTACT_METHODS, RETRY_OUTCOMES } from "@/lib/constants";
import type { UserLite } from "@/lib/queries";
import type { FormState } from "@/actions/shared";
import { Field, FormMessage, SelectOptions, SubmitButton } from "@/components/form";
import { useActionForm } from "@/components/use-action-form";
import { QuickDates } from "@/components/quick-dates";
import { cn } from "@/components/ui";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

export function AssignForm({
  action,
  users,
  current,
  meId,
}: {
  action: Action;
  users: UserLite[];
  current: number | null;
  meId: number;
}) {
  const { state, pending, formProps } = useActionForm(action);
  const [due, setDue] = useState("");
  return (
    <form {...formProps} className="space-y-3" noValidate>
      <FormMessage state={state} />
      <Field label={current ? "Reassign to" : "Assign to"} name="assigned_to" state={state}>
        <select id="assigned_to" name="assigned_to" defaultValue={current ? String(current) : ""} className="input">
          <option value="" disabled>Choose an employee…</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}{u.id === meId ? " (me)" : ""}</option>)}
        </select>
      </Field>
      <Field label="Contact them by" name="due_at" state={state} hint="Default: within 2 hours">
        <input id="due_at" name="due_at" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="input" />
        <QuickDates onPick={setDue} />
      </Field>
      <Field label="Note for them" name="note" state={state} hint="Optional">
        <input id="note" name="note" className="input" placeholder="Please call and explain our website packages" />
      </Field>
      <SubmitButton pending={pending} className="btn-primary w-full">{current ? "Reassign" : "Assign"}</SubmitButton>
    </form>
  );
}

export function ContactLogForm({ action, defaultMethod }: { action: Action; defaultMethod: string }) {
  const { state, pending, formProps } = useActionForm(action, { resetOnSuccess: true });
  const [method, setMethod] = useState(defaultMethod);
  const [outcome, setOutcome] = useState("answered");
  const [follow, setFollow] = useState("");
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) {
      setOutcome("answered");
      setFollow("");
    }
  }
  const retry = RETRY_OUTCOMES.has(outcome);

  return (
    <form {...formProps} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <div>
        <span className="mb-1.5 block text-sm font-medium">How did you contact them?</span>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Contact method">
          {CONTACT_METHODS.map((m) => (
            <label
              key={m.value}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-1.5 text-sm ring-1 ring-inset transition has-focus-visible:ring-2 has-focus-visible:ring-brand",
                method === m.value ? "bg-brand-soft font-medium text-brand ring-brand/40" : "bg-surface text-ink-2 ring-line-strong hover:text-ink"
              )}
            >
              <input type="radio" name="method" value={m.value} checked={method === m.value} onChange={() => setMethod(m.value)} className="sr-only" />
              {m.label}
            </label>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Outcome" name="outcome" state={state} required>
          <select id="outcome" name="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} className="input">
            <SelectOptions options={CALL_OUTCOMES} />
          </select>
        </Field>
        <Field label="Inquiry is now" name="status" state={state}>
          <select id="status" name="status" defaultValue="contacted" className="input">
            <option value="contacted">Contacted — talking to them</option>
            <option value="qualified">Qualified — real opportunity</option>
            <option value="closed">Closed — not interested / spam</option>
          </select>
        </Field>
        <Field label="What happened?" name="notes" state={state} className="sm:col-span-2">
          <textarea id="notes" name="notes" rows={3} className="input" placeholder="Explained packages, they want a quote for a 5-page site…" />
        </Field>
        <Field label="Follow up on" name="follow_up_at" state={state}>
          <input id="follow_up_at" name="follow_up_at" type="datetime-local" value={follow} onChange={(e) => setFollow(e.target.value)} className="input" />
          <QuickDates onPick={setFollow} />
        </Field>
        <div className="flex items-end">
          {retry && !follow && (
            <p className="flex items-center gap-1.5 text-xs text-ink-2">
              <BellRing className="size-3.5 text-brand" /> A “try again” reminder will be set for tomorrow, 10:00 AM.
            </p>
          )}
        </div>
      </div>
      <div className="grid sm:flex sm:justify-end">
        <SubmitButton pending={pending}>Save contact</SubmitButton>
      </div>
    </form>
  );
}
