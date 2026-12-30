"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import type { Option } from "@/lib/constants";
import type { FormState } from "@/actions/shared";
import { cn } from "./ui";

export function Field({
  label,
  name,
  hint,
  state,
  children,
  className,
  required,
}: {
  label: string;
  name: string;
  hint?: ReactNode;
  state?: FormState;
  children: ReactNode;
  className?: string;
  required?: boolean;
}) {
  const error = state?.fieldErrors?.[name]?.[0];
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={name} className="block text-sm font-medium text-ink">
        {label}
        {required && <span className="ml-0.5 text-alert">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-alert" id={`${name}-error`}>{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-3">{hint}</p>
      ) : null}
    </div>
  );
}

export function SelectOptions({ options, placeholder }: { options: Option[]; placeholder?: string }) {
  return (
    <>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </>
  );
}

export function SubmitButton({
  children,
  pendingText = "Saving…",
  className = "btn-primary",
  name,
  value,
  pending: pendingProp,
}: {
  children: ReactNode;
  pendingText?: string;
  className?: string;
  name?: string;
  value?: string;
  /** Pass when the form is submitted via useActionForm (useFormStatus can't see it). */
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value}>
      {pending && (
        <svg className="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" />
          <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )}
      {pending ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state.error)
    return (
      <div role="alert" className="rounded-lg border border-alert/20 bg-alert-soft px-3 py-2 text-sm text-alert">
        {state.error}
      </div>
    );
  if (state.ok && state.message)
    return (
      <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        ✓ {state.message}
      </div>
    );
  return null;
}

/** Visually-grouped section inside long forms. */
export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-b border-line py-6 first:pt-0 last:border-0 last:pb-0 lg:grid-cols-[220px_1fr]">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && <p className="mt-1 text-xs leading-relaxed text-ink-2">{description}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}
