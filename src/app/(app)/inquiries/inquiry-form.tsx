"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { INQUIRY_CHANNELS, PRIORITIES, SERVICES } from "@/lib/constants";
import type { UserLite } from "@/lib/queries";
import { createInquiry } from "@/actions/inquiries";
import { checkDuplicatePhone } from "@/actions/clients";
import { Field, FormMessage, FormSection, SelectOptions, SubmitButton } from "@/components/form";
import { useActionForm } from "@/components/use-action-form";
import { QuickDates } from "@/components/quick-dates";
import { cn } from "@/components/ui";

type Dup = { id: number; label: string; status: string };

export function InquiryForm({ users, meId }: { users: UserLite[]; meId: number }) {
  const { state, pending, formProps } = useActionForm(createInquiry, { resetOnSuccess: true });
  const [channel, setChannel] = useState("whatsapp");
  const [assignee, setAssignee] = useState("");
  const [due, setDue] = useState("");
  const [dups, setDups] = useState<Dup[]>([]);
  const lastChecked = useRef("");

  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) {
      setAssignee("");
      setDue("");
      setDups([]);
    }
  }

  async function onPhoneBlur(e: React.FocusEvent<HTMLInputElement>) {
    const v = e.currentTarget.value.trim();
    if (v === lastChecked.current) return;
    lastChecked.current = v;
    setDups(v.replace(/\D/g, "").length >= 7 ? await checkDuplicatePhone(v) : []);
  }

  return (
    <form {...formProps} className="card p-4 sm:p-6" noValidate>
      <div className="mb-6"><FormMessage state={state} /></div>

      <FormSection title="Who asked" description="The number or email they contacted you from.">
        <div className="space-y-1.5 sm:col-span-2">
          <span className="block text-sm font-medium">Came in via <span className="text-alert">*</span></span>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Channel">
            {INQUIRY_CHANNELS.map((c) => (
              <label
                key={c.value}
                className={cn(
                  "cursor-pointer rounded-lg px-3 py-1.5 text-sm ring-1 ring-inset transition has-focus-visible:ring-2 has-focus-visible:ring-brand",
                  channel === c.value ? "bg-brand-soft font-medium text-brand ring-brand/40" : "bg-surface text-ink-2 ring-line-strong hover:text-ink"
                )}
              >
                <input type="radio" name="channel" value={c.value} checked={channel === c.value} onChange={() => setChannel(c.value)} className="sr-only" />
                {c.label}
              </label>
            ))}
          </div>
        </div>
        <Field label={channel === "whatsapp" ? "WhatsApp number" : "Phone number"} name="phone" state={state}>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoFocus autoComplete="off" className="input font-mono" onBlur={onPhoneBlur} placeholder="03214659…" />
        </Field>
        <Field label="Email" name="email" state={state}>
          <input id="email" name="email" type="email" autoComplete="off" className="input" />
        </Field>
        {dups.length > 0 && (
          <div role="status" className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 sm:col-span-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              Existing client:{" "}
              {dups.map((d, i) => (
                <span key={d.id}>
                  {i > 0 && ", "}
                  <Link href={`/clients/${d.id}`} target="_blank" className="font-medium underline">{d.label}</Link> ({d.status})
                </span>
              ))}
              . You can link this inquiry to them later.
            </div>
          </div>
        )}
        <Field label="Name" name="name" state={state} hint="If they told you">
          <input id="name" name="name" className="input" />
        </Field>
        <Field label="Company" name="company" state={state} hint="Optional">
          <input id="company" name="company" className="input" />
        </Field>
      </FormSection>

      <FormSection title="What they asked" description="Pick the product or service and copy their message.">
        <Field label="Interested in" name="interest" state={state}>
          <input id="interest" name="interest" list="services" className="input" placeholder="Website development" />
          <datalist id="services">
            {SERVICES.map((s) => <option key={s} value={s} />)}
          </datalist>
        </Field>
        <Field label="Priority" name="priority" state={state}>
          <select id="priority" name="priority" defaultValue="medium" className="input">
            <SelectOptions options={PRIORITIES} />
          </select>
        </Field>
        <Field label="Their message / request" name="message" state={state} className="sm:col-span-2" required>
          <textarea id="message" name="message" rows={4} className="input" placeholder="Sent a WhatsApp message asking about website creation for their shop…" />
        </Field>
      </FormSection>

      <FormSection title="Assign" description="Pick who will call them back. They get a reminder (due in 2 hours unless you choose a time).">
        <Field label="Assign to" name="assigned_to" state={state}>
          <select id="assigned_to" name="assigned_to" value={assignee} onChange={(e) => setAssignee(e.target.value)} className="input">
            <option value="">Leave unassigned (goes to the New queue)</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}{u.id === meId ? " (me)" : ""}</option>)}
          </select>
        </Field>
        <Field label="Contact them by" name="due_at" state={state} hint={assignee ? "Default: within 2 hours" : undefined}>
          <input id="due_at" name="due_at" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="input" />
          <QuickDates onPick={setDue} />
        </Field>
      </FormSection>

      <div className="form-actions">
        <Link href="/inquiries" className="btn-ghost">Cancel</Link>
        <SubmitButton className="btn-secondary" name="_intent" value="save_new" pending={pending}>Save & add another</SubmitButton>
        <SubmitButton pending={pending}>{assignee ? "Save & assign" : "Save inquiry"}</SubmitButton>
      </div>
    </form>
  );
}
