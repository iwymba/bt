import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { get } from "./db";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  signSession,
  verifySession,
} from "./session";

export type CurrentUser = {
  id: number;
  name: string;
  email: string;
  role: "admin" | "manager" | "employee";
};

export async function createSession(userId: number, role: string) {
  const token = await signSession({ userId, role });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Data Access Layer entry point: reads the cookie, verifies it, loads the user. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session) return null;
  const user = await get<CurrentUser>(
    "SELECT id, name, email, role FROM users WHERE id = ? AND active = 1",
    session.userId
  );
  return user ?? null;
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export const isManager = (u: CurrentUser) => u.role === "admin" || u.role === "manager";

export async function requireManager(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isManager(user)) redirect("/");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}
