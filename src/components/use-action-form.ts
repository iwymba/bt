"use client";

import { type FormEvent, startTransition, useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/actions/shared";

/**
 * useActionState wrapper that submits through a transition instead of the
 * native form action, so a validation error doesn't wipe what the user typed
 * (React resets uncontrolled forms after a form action). The clicked submit
 * button's name/value (e.g. `_intent=save_new`) is still sent.
 */
export function useActionForm(
  action: (state: FormState, fd: FormData) => Promise<FormState>,
  opts: { resetOnSuccess?: boolean } = {}
) {
  const [state, dispatch, pending] = useActionState(action, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);
  const reset = opts.resetOnSuccess ?? false;

  useEffect(() => {
    if (state.ok && reset) {
      ref.current?.reset();
      ref.current?.querySelector<HTMLElement>("[autofocus], input:not([type=hidden])")?.focus();
    }
  }, [state, reset]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => dispatch(fd));
  }

  return { state, pending, formProps: { ref, onSubmit } };
}
