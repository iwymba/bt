import { SignJWT, jwtVerify } from "jose";

/** Shared by proxy.ts and server code – no database access here. */
export const SESSION_COOKIE = "bm_session";
const MAX_AGE_DAYS = 7;
export const SESSION_MAX_AGE = MAX_AGE_DAYS * 24 * 60 * 60;

const secret = process.env.SESSION_SECRET;
if (!secret && process.env.NODE_ENV === "production") {
  console.warn("[auth] SESSION_SECRET is not set – using an insecure fallback.");
}
const key = new TextEncoder().encode(
  secret ?? "dev-only-insecure-secret-change-me-0123456789"
);

export type SessionPayload = { userId: number; role: string };

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_DAYS}d`)
    .sign(key);
}

export async function verifySession(
  token: string | undefined
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (typeof payload.userId !== "number") return null;
    return { userId: payload.userId, role: String(payload.role) };
  } catch {
    return null;
  }
}
