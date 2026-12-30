"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { get, run } from "@/lib/db";
import { createSession, destroySession, requireUser } from "@/lib/auth";
import type { FormState } from "./shared";

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const next = String(fd.get("next") ?? "/");

  if (!email || !password) return { error: "Enter your email and password." };

  const user = await get<{ id: number; role: string; password_hash: string; active: number }>(
    "SELECT id, role, password_hash, active FROM users WHERE lower(email) = lower(?)",
    email
  );
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return { error: "Incorrect email or password." };
  }
  if (!user.active) return { error: "This account has been disabled. Contact your admin." };

  await createSession(user.id, user.role);
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    password: z.string().min(6, "At least 6 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = passwordSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const row = (await get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", me.id))!;
  if (!(await bcrypt.compare(parsed.data.current, row.password_hash))) {
    return { fieldErrors: { current: ["Current password is wrong"] } };
  }
  await run("UPDATE users SET password_hash = ? WHERE id = ?", await bcrypt.hash(parsed.data.password, 10), me.id);
  return { ok: true, message: "Password updated." };
}
