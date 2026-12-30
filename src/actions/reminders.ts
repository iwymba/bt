"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { get, run } from "@/lib/db";
import { isManager, requireUser } from "@/lib/auth";
import { addDays, addHours, fromInput, nowLocal } from "@/lib/time";
import { type FormState, fail, formObject, optionalId } from "./shared";

const refreshAll = () => revalidatePath("/", "layout");

const reminderSchema = z.object({
  title: z.string().trim().min(2, "What needs to be done?").max(300),
  due_at: z
    .string()
    .transform((v) => fromInput(v))
    .refine((v) => v !== null, "Pick a date and time"),
  user_id: optionalId,
  client_id: optionalId,
  inquiry_id: optionalId,
});

export async function createReminder(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = reminderSchema.safeParse(formObject(fd));
  if (!parsed.success) return fail(parsed.error);
  const v = parsed.data;
  // Employees create reminders for themselves; managers can set them for anyone.
  const owner = v.user_id && isManager(me) ? v.user_id : me.id;
  await run(
    `INSERT INTO reminders (user_id, client_id, inquiry_id, title, due_at, created_by, created_at)
     VALUES (?,?,?,?,?,?,?)`,
    owner, v.client_id, v.inquiry_id, v.title, v.due_at!, me.id, nowLocal()
  );
  refreshAll();
  return { ok: true, message: "Reminder added." };
}

async function ownReminder(id: number) {
  const me = await requireUser();
  const r = await get<{ id: number; user_id: number; due_at: string; done: number }>(
    "SELECT id, user_id, due_at, done FROM reminders WHERE id = ?",
    id
  );
  if (!r || (r.user_id !== me.id && !isManager(me))) throw new Error("Not allowed");
  return r;
}

export async function toggleReminder(id: number) {
  const r = await ownReminder(id);
  await run("UPDATE reminders SET done = ?, done_at = ? WHERE id = ?", r.done ? 0 : 1, r.done ? null : nowLocal(), id);
  refreshAll();
}

export async function snoozeReminder(id: number, by: "1h" | "1d" | "1w") {
  await ownReminder(id);
  const now = nowLocal();
  const due = by === "1h" ? addHours(now, 1) : by === "1d" ? addDays(now, 1) : addDays(now, 7);
  await run("UPDATE reminders SET due_at = ?, done = 0, done_at = NULL WHERE id = ?", due, id);
  refreshAll();
}

export async function deleteReminder(id: number) {
  await ownReminder(id);
  await run("DELETE FROM reminders WHERE id = ?", id);
  refreshAll();
}
