import { z } from "zod";
import { get, run } from "@/lib/db";
import { addDays, nowLocal } from "@/lib/time";

export type FormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const text = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const optionalEmail = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email")
  .transform((v) => (v === "" ? null : v.toLowerCase()))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export const optionalId = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v && /^\d+$/.test(v) ? Number(v) : null));

/** FormData → plain object of strings (checkboxes become "on"). */
export function formObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v;
  return out;
}

export function fail(error: z.ZodError): FormState {
  return {
    error: "Please fix the highlighted fields.",
    fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[]>,
  };
}

/** Default "call again" time for no-answer outcomes: tomorrow at 10:00. */
export function defaultRetryTime(): string {
  return `${addDays(nowLocal(), 1).slice(0, 10)}T10:00:00`;
}

/**
 * Keep one open follow-up reminder per (client|inquiry, user):
 * reschedule it if it exists, otherwise create it.
 */
export async function upsertFollowUp(opts: {
  kind: "client" | "inquiry";
  id: number;
  userId: number;
  dueAt: string;
  title: string;
  createdBy: number;
}) {
  const col = opts.kind === "client" ? "client_id" : "inquiry_id";
  const existing = await get<{ id: number }>(
    `SELECT id FROM reminders WHERE ${col} = ? AND user_id = ? AND done = 0 ORDER BY due_at LIMIT 1`,
    opts.id,
    opts.userId
  );
  if (existing) {
    await run("UPDATE reminders SET due_at = ?, title = ? WHERE id = ?", opts.dueAt, opts.title, existing.id);
  } else {
    await run(
      `INSERT INTO reminders (user_id, ${col}, title, due_at, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      opts.userId,
      opts.id,
      opts.title,
      opts.dueAt,
      opts.createdBy,
      nowLocal()
    );
  }
}

export async function completeFollowUps(kind: "client" | "inquiry", id: number, userId?: number) {
  const col = kind === "client" ? "client_id" : "inquiry_id";
  if (userId) {
    await run(`UPDATE reminders SET done = 1, done_at = ? WHERE ${col} = ? AND user_id = ? AND done = 0`, nowLocal(), id, userId);
  } else {
    await run(`UPDATE reminders SET done = 1, done_at = ? WHERE ${col} = ? AND done = 0`, nowLocal(), id);
  }
}
