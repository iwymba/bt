"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { get, run } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { nowLocal } from "@/lib/time";
import { ROLES, values } from "@/lib/constants";
import { type FormState, fail, formObject, text } from "./shared";

const employeeSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(120),
  email: z.string().trim().toLowerCase().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email"),
  phone: text(40),
  role: z.enum(values(ROLES)),
  password: z.string().min(6, "At least 6 characters"),
});

export async function createEmployee(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = employeeSchema.safeParse(formObject(fd));
  if (!parsed.success) return fail(parsed.error);
  const v = parsed.data;
  if (await get("SELECT id FROM users WHERE lower(email) = lower(?)", v.email)) {
    return { fieldErrors: { email: ["An account with this email already exists"] } };
  }
  await run(
    "INSERT INTO users (name, email, phone, role, password_hash, created_at) VALUES (?,?,?,?,?,?)",
    v.name, v.email, v.phone, v.role, await bcrypt.hash(v.password, 10), nowLocal()
  );
  revalidatePath("/", "layout");
  return { ok: true, message: `${v.name} can now sign in with ${v.email}.` };
}

export async function setEmployeeRole(id: number, role: string) {
  const me = await requireAdmin();
  if (id === me.id || !values(ROLES).includes(role)) return;
  await run("UPDATE users SET role = ? WHERE id = ?", role, id);
  revalidatePath("/team");
}

/** Form-friendly variant: <form action={changeRole.bind(null, id)}> with a "role" select. */
export async function changeRole(id: number, fd: FormData) {
  await setEmployeeRole(id, String(fd.get("role") ?? ""));
}

export async function toggleEmployee(id: number) {
  const me = await requireAdmin();
  if (id === me.id) return;
  await run("UPDATE users SET active = 1 - active WHERE id = ?", id);
  revalidatePath("/", "layout");
}

export async function resetPassword(id: number, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const password = String(fd.get("password") ?? "");
  if (password.length < 6) return { fieldErrors: { password: ["At least 6 characters"] } };
  await run("UPDATE users SET password_hash = ? WHERE id = ?", await bcrypt.hash(password, 10), id);
  return { ok: true, message: "Password reset." };
}
