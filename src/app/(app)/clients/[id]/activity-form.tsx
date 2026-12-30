"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { BUSINESS_STATUSES, CALL_OUTCOMES, CONTACT_METHODS, RETRY_OUTCOMES } from "@/lib/constants";
import type { FormState } from "@/actions/shared";
import { Field, FormMessage, SelectOptions, SubmitButton } from "@/components/form";
import { useActionForm } from "@/components/use-action-form";
import { QuickDates } from "@/components/quick-dates";
import { cn } from "@/components/ui";

/** "Log call / update" form on the client page. */
export function ActivityForm({
  action,
  defaultMethod,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  defaultMethod: string;
}) {
  const { state, pending, formProps } = useActionForm(action, { resetOnSuccess: true });
  const [method, setMethod] = useState(defaultMethod);
  const [outcome, setOutcome] = useState("");
  const [followUp, setFollowUp] = useState("");

  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) {
      setOutcome("");
      setFollowUp("");
    }
  }

  const retry = RETRY_OUTCOMES.has(outcome);
  const methods = [...CONTACT_METHODS, { value: "note", label: "Just a note" }];

  return (
    <form {...formProps} className="space-y-4" noValidate>
      <FormMessage state={state} />

      <div>
        <span className="mb-1.5 block text-sm font-medium">How did you reach them?</span>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Contact method">
          {methods.map((m) => (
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
        {method !== "note" && (
          <Field label="Outcome" name="outcome" state={state}>
            <select id="outcome" name="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} className="input">
              <SelectOptions options={CALL_OUTCOMES} placeholder="— Select —" />
            </select>
          </Field>
        )}
        <Field label="Change status to" name="status_to" state={state}>
          <select id="status_to" name="status_to" defaultValue="" className="input">
            <SelectOptions options={BUSINESS_STATUSES} placeholder="Keep current status" />
          </select>
        </Field>
        <Field label="Notes" name="notes" state={state} className="sm:col-span-2">
          <textarea id="notes" name="notes" rows={3} className="input" placeholder="What did they say? e.g. “Wants a quote by Friday, prefers to meet in person.”" />
        </Field>
        <Field label="Next action" name="next_action" state={state}>
          <input id="next_action" name="next_action" className="input" placeholder={retry ? "Call again" : "e.g. Send proposal"} />
        </Field>
        <Field label="Follow-up on" name="follow_up_at" state={state}>
          <input id="follow_up_at" name="follow_up_at" type="datetime-local" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className="input" />
          <QuickDates onPick={setFollowUp} />
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs text-ink-3">
          {retry && !followUp ? (
            <><BellRing className="size-3.5 text-brand" /> Reminder will be set for tomorrow, 10:00 AM.</>
          ) : followUp ? (
            <><BellRing className="size-3.5 text-brand" /> The client owner gets a reminder at that time.</>
          ) : null}
        </p>
        <SubmitButton pending={pending}>Save update</SubmitButton>
      </div>
    </form>
  );
}
