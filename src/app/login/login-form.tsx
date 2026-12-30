"use client";

import { useSearchParams } from "next/navigation";
import { login } from "@/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { useActionForm } from "@/components/use-action-form";

export function LoginForm() {
  const { state, pending, formProps } = useActionForm(login);
  const next = useSearchParams().get("next") ?? "/";
  return (
    <form {...formProps} className="mt-8 space-y-4">
      <input type="hidden" name="next" value={next} />
      <FormMessage state={state} />
      <Field label="Email" name="email">
        <input id="email" name="email" type="email" autoComplete="email" required className="input" placeholder="you@company.com" />
      </Field>
      <Field label="Password" name="password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </Field>
      <SubmitButton className="btn-primary w-full" pendingText="Signing in…" pending={pending}>Sign in</SubmitButton>
    </form>
  );
}
