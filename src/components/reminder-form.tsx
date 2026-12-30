"use client";

import { useState } from "react";
import { createReminder } from "@/actions/reminders";
import type { UserLite } from "@/lib/queries";
import { Field, FormMessage, SubmitButton } from "./form";
import { useActionForm } from "./use-action-form";
import { QuickDates } from "./quick-dates";

/** Add a reminder; optionally linked to a client or inquiry. Managers may pick the owner. */
export function ReminderForm({
  clientId,
  inquiryId,
  users,
  meId,
  defaultTitle = "",
  compact = false,
}: {
  clientId?: number;
  inquiryId?: number;
  users?: UserLite[];
  meId: number;
  defaultTitle?: string;
  compact?: boolean;
}) {
  const { state, pending, formProps } = useActionForm(createReminder, { resetOnSuccess: true });
  const [due, setDue] = useState("");
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setDue("");
  }

  return (
    <form {...formProps} className="space-y-3" noValidate>
      <FormMessage state={state} />
      {clientId && <input type="hidden" name="client_id" value={clientId} />}
      {inquiryId && <input type="hidden" name="inquiry_id" value={inquiryId} />}
      <Field label="Remind about" name="title" state={state}>
        <input id="title" name="title" defaultValue={defaultTitle} className="input" placeholder="Call again about the website quote" />
      </Field>
      <div className={compact ? "space-y-3" : "grid gap-3 sm:grid-cols-2"}>
        <Field label="When" name="due_at" state={state}>
          <input id="due_at" name="due_at" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="input" />
          <QuickDates onPick={setDue} />
        </Field>
        {users && users.length > 1 && (
          <Field label="For" name="user_id" state={state}>
            <select id="user_id" name="user_id" defaultValue={String(meId)} className="input">
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}{u.id === meId ? " (me)" : ""}</option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <SubmitButton pending={pending} className="btn-primary w-full sm:w-auto">Add reminder</SubmitButton>
    </form>
  );
}
