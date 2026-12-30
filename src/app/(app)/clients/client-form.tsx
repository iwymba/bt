"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AlertTriangle, BellRing } from "lucide-react";
import {
  BUSINESS_STATUSES,
  CALL_OUTCOMES,
  CLIENT_SOURCES,
  CONTACT_METHODS,
  PRIORITIES,
  RETRY_OUTCOMES,
} from "@/lib/constants";
import type { Client, UserLite } from "@/lib/queries";
import type { FormState } from "@/actions/shared";
import { checkDuplicatePhone } from "@/actions/clients";
import { Field, FormMessage, FormSection, SelectOptions, SubmitButton } from "@/components/form";
import { useActionForm } from "@/components/use-action-form";
import { QuickDates } from "@/components/quick-dates";

type Dup = { id: number; label: string; status: string };

export function ClientForm({
  action,
  users,
  meId,
  client,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  users: UserLite[];
  meId: number;
  client?: Client;
}) {
  const editing = Boolean(client);
  const { state, pending, formProps } = useActionForm(action, { resetOnSuccess: !editing });
  const [outcome, setOutcome] = useState("");
  const [followUp, setFollowUp] = useState(client?.follow_up_at?.slice(0, 16) ?? "");
  const [sameWa, setSameWa] = useState(client ? !client.whatsapp || client.whatsapp === client.phone : true);
  const [dups, setDups] = useState<Dup[]>([]);
  const lastChecked = useRef("");

  // After "Save & add another", clear the controlled fields too (the hook resets the rest).
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok && !editing) {
      setOutcome("");
      setFollowUp("");
      setSameWa(true);
      setDups([]);
    }
  }

  async function onPhoneBlur(e: React.FocusEvent<HTMLInputElement>) {
    const v = e.currentTarget.value.trim();
    if (v === lastChecked.current) return;
    lastChecked.current = v;
    setDups(v.replace(/\D/g, "").length >= 7 ? await checkDuplicatePhone(v, client?.id) : []);
  }

  const retry = RETRY_OUTCOMES.has(outcome);
  const err = (name: string) => (state.fieldErrors?.[name] ? { "aria-invalid": true as const, "aria-describedby": `${name}-error` } : {});

  return (
    <form {...formProps} className="card p-4 sm:p-6" noValidate>
      <div className="mb-6"><FormMessage state={state} /></div>

      <FormSection title="Contact details" description="At least one of phone, WhatsApp or email is required.">
        <Field label="Mobile number" name="phone" state={state} hint="e.g. 0771234567 or +94 77 123 4567">
          <input
            id="phone" name="phone" type="tel" inputMode="tel" autoFocus={!editing} autoComplete="off"
            defaultValue={client?.phone ?? ""} className="input font-mono" onBlur={onPhoneBlur} {...err("phone")}
          />
        </Field>
        <Field label="WhatsApp number" name="whatsapp" state={state}>
          <input
            id="whatsapp" name="whatsapp" type="tel" inputMode="tel" disabled={sameWa}
            defaultValue={client?.whatsapp ?? ""} placeholder={sameWa ? "Same as mobile number" : ""}
            className="input font-mono disabled:bg-page disabled:text-ink-3" {...err("whatsapp")}
          />
          <label className="mt-1.5 flex items-center gap-2 text-xs text-ink-2">
            <input type="checkbox" name="whatsapp_same" checked={sameWa} onChange={(e) => setSameWa(e.target.checked)} className="size-3.5 accent-brand" />
            WhatsApp is the same as the mobile number
          </label>
        </Field>

        {dups.length > 0 && (
          <div role="status" className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 sm:col-span-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              This number is already saved for{" "}
              {dups.map((d, i) => (
                <span key={d.id}>
                  {i > 0 && ", "}
                  <Link href={`/clients/${d.id}`} target="_blank" className="font-medium underline">{d.label}</Link>{" "}
                  <span className="text-amber-800/80">({d.status})</span>
                </span>
              ))}
              . You can still save a new record if it is a different person.
            </div>
          </div>
        )}

        <Field label="Email" name="email" state={state} className="sm:col-span-2">
          <input id="email" name="email" type="email" autoComplete="off" defaultValue={client?.email ?? ""} className="input" {...err("email")} />
        </Field>
      </FormSection>

      <FormSection title="Client & business" description="Who they are and where they are.">
        <Field label="Client name" name="contact_name" state={state}>
          <input id="contact_name" name="contact_name" defaultValue={client?.contact_name ?? ""} placeholder="Mr. Lakshan" className="input" />
        </Field>
        <Field label="Company name" name="company_name" state={state}>
          <input id="company_name" name="company_name" defaultValue={client?.company_name ?? ""} placeholder="Fire Jewellery" className="input" />
        </Field>
        <Field label="Location" name="location" state={state}>
          <input id="location" name="location" defaultValue={client?.location ?? ""} placeholder="Colombo" className="input" />
        </Field>
        <Field label="Industry" name="industry" state={state} hint="Optional">
          <input id="industry" name="industry" defaultValue={client?.industry ?? ""} placeholder="Jewellery retail" className="input" />
        </Field>
        <Field label="Client requirements" name="requirements" state={state} className="sm:col-span-2" hint="What do they need? e.g. “Add Orva Orem integration to their website”">
          <textarea id="requirements" name="requirements" rows={3} defaultValue={client?.requirements ?? ""} className="input" />
        </Field>
      </FormSection>

      <FormSection
        title={editing ? "Status" : "This contact"}
        description={editing ? "Use “Log call / update” on the client page to record each new call." : "How you reached them and what happened."}
      >
        <Field label="Reached via" name="contact_method" state={state} required>
          <select id="contact_method" name="contact_method" defaultValue={client?.contact_method ?? "phone"} className="input">
            <SelectOptions options={CONTACT_METHODS} />
          </select>
        </Field>
        {!editing && (
          <Field label="Outcome" name="last_outcome" state={state}>
            <select id="last_outcome" name="last_outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} className="input">
              <SelectOptions options={CALL_OUTCOMES} placeholder="— Select —" />
            </select>
          </Field>
        )}
        <Field label="Business status" name="business_status" state={state} required>
          <select id="business_status" name="business_status" defaultValue={client?.business_status ?? "contacted"} className="input">
            <SelectOptions options={BUSINESS_STATUSES} />
          </select>
        </Field>
        <Field label="Priority" name="priority" state={state}>
          <select id="priority" name="priority" defaultValue={client?.priority ?? "medium"} className="input">
            <SelectOptions options={PRIORITIES} />
          </select>
        </Field>
        {!editing && (
          <Field label="Notes from this call" name="notes" state={state} className="sm:col-span-2" hint="Anything worth remembering — what they said, objections, budget…">
            <textarea id="notes" name="notes" rows={2} className="input" />
          </Field>
        )}
      </FormSection>

      <FormSection title="Next step & reminder" description="Set a date and the owner gets a reminder. “No answer”, “Busy” and “Call back” create one automatically.">
        <Field label="Next action" name="next_action" state={state} className="sm:col-span-2">
          <input
            id="next_action" name="next_action" defaultValue={client?.next_action ?? ""} className="input"
            placeholder={retry ? "Call again" : "Meet in person to discuss the website"}
          />
        </Field>
        <Field label="Follow-up date & time" name="follow_up_at" state={state}>
          <input id="follow_up_at" name="follow_up_at" type="datetime-local" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className="input" />
          <QuickDates onPick={setFollowUp} />
        </Field>
        <Field label="Assigned to" name="assigned_to" state={state} hint="Who owns this client and gets the reminders">
          <select id="assigned_to" name="assigned_to" defaultValue={String(client?.assigned_to ?? meId)} className="input">
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}{u.id === meId ? " (me)" : ""}</option>
            ))}
          </select>
        </Field>
        <Field label="Lead source" name="source" state={state}>
          <select id="source" name="source" defaultValue={client?.source ?? "cold_call"} className="input">
            <SelectOptions options={CLIENT_SOURCES} />
          </select>
        </Field>
        {retry && !followUp && (
          <p className="flex items-center gap-2 rounded-lg bg-brand-soft px-3 py-2 text-xs text-ink sm:col-span-2">
            <BellRing className="size-4 text-brand" /> No date picked — a “call again” reminder will be set for tomorrow, 10:00 AM.
          </p>
        )}
      </FormSection>

      <div className="form-actions">
        <Link href={client ? `/clients/${client.id}` : "/clients"} className="btn-ghost">Cancel</Link>
        {!editing && (
          <SubmitButton className="btn-secondary" name="_intent" value="save_new" pending={pending}>
            Save & add another
          </SubmitButton>
        )}
        <SubmitButton pending={pending}>{editing ? "Save changes" : "Save client"}</SubmitButton>
      </div>
    </form>
  );
}
