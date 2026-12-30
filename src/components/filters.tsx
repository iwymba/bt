"use client";

import type { ComponentProps } from "react";

/** A <select> that submits its form as soon as the value changes (used with next/form for GET filters). */
export function AutoSubmitSelect(props: ComponentProps<"select">) {
  return (
    <select
      {...props}
      onChange={(e) => {
        props.onChange?.(e);
        e.currentTarget.form?.requestSubmit();
      }}
    />
  );
}

/** A confirm-before-submit button for destructive actions. */
export function ConfirmButton({
  message,
  ...props
}: ComponentProps<"button"> & { message: string }) {
  return (
    <button
      {...props}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
        props.onClick?.(e);
      }}
    />
  );
}
