"use client";

import { ROLES } from "@/lib/constants";
import type { FormState } from "@/actions/shared";
import { createEmployee } from "@/actions/team";
import { Field, FormMessage, SelectOptions, SubmitButton } from "@/components/form";
import { useActionForm } from "@/components/use-action-form";

export function EmployeeForm() {
  const { state, pending, formProps } = useActionForm(createEmployee, { resetOnSuccess: true });
  return (
    <form {...formProps} className="space-y-3" noValidate>
      <FormMessage state={state} />
      <Field label="Full name" name="name" state={state} required>
        <input id="name" name="name" className="input" autoComplete="off" />
      </Field>
      <Field label="Email (used to sign in)" name="email" state={state} required>
        <input id="email" name="email" type="email" className="input" autoComplete="off" />
      </Field>
      <Field label="Phone" name="phone" state={state}>
        <input id="phone" name="phone" type="tel" className="input" autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Role" name="role" state={state}>
          <select id="role" name="role" defaultValue="employee" className="input">
            <SelectOptions options={ROLES} />
          </select>
        </Field>
        <Field label="Password" name="password" state={state} required>
          <input id="password" name="password" type="text" className="input font-mono" autoComplete="new-password" placeholder="min 6 chars" />
        </Field>
      </div>
      <SubmitButton pending={pending} className="btn-primary w-full">Add team member</SubmitButton>
      <p className="text-xs text-ink-3">Share the email and password with them; they can change it in Settings.</p>
    </form>
  );
}

export function ResetPasswordForm({ action }: { action: (s: FormState, fd: FormData) => Promise<FormState> }) {
  const { state, pending, formProps } = useActionForm(action, { resetOnSuccess: true });
  return (
    <form {...formProps} className="flex flex-wrap items-start gap-2" noValidate>
      <div>
        <input name="password" type="text" placeholder="New password" aria-label="New password" className="input h-8 w-40 font-mono text-xs" autoComplete="new-password" />
        {state.fieldErrors?.password && <p className="mt-1 text-xs text-alert">{state.fieldErrors.password[0]}</p>}
        {state.ok && <p className="mt-1 text-xs text-emerald-700">✓ {state.message}</p>}
      </div>
      <SubmitButton pending={pending} className="btn-secondary btn-sm" pendingText="…">Set</SubmitButton>
    </form>
  );
}
