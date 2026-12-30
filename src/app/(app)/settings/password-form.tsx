"use client";

import { changePassword } from "@/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { useActionForm } from "@/components/use-action-form";

export function PasswordForm() {
  const { state, pending, formProps } = useActionForm(changePassword, { resetOnSuccess: true });
  return (
    <form {...formProps} className="max-w-sm space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Current password" name="current" state={state}>
        <input id="current" name="current" type="password" autoComplete="current-password" className="input" />
      </Field>
      <Field label="New password" name="password" state={state}>
        <input id="password" name="password" type="password" autoComplete="new-password" className="input" />
      </Field>
      <Field label="Confirm new password" name="confirm" state={state}>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" className="input" />
      </Field>
      <SubmitButton pending={pending}>Update password</SubmitButton>
    </form>
  );
}
