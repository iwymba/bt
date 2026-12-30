import { AsyncLocalStorage } from "node:async_hooks";
import postgres from "postgres";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { nowLocal } from "./time";

/**
 * Supabase Postgres, used from the server only. Two ways to connect (schema: supabase/migrations):
 *
 * 1. DATABASE_URL: a direct Postgres connection (Connect → Transaction pooler, port 6543).
 * 2. NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) + SUPABASE_SECRET_KEY: queries go over HTTPS to the
 *    public.app_exec() function, which only the secret (service_role) key may call.
 *
 * DATABASE_URL wins when it is set to a real value.
 */
type Sql = postgres.Sql<Record<string, never>>;
type Param = string | number | boolean | null | undefined;
type Rows<T> = T[] & { count: number };

const PLACEHOLDER = /\[YOUR-[A-Z-]*PASSWORD\]|aws-0-REGION/i;

/** SUPABASE_URL (server-only, read at runtime) or the public URL baked in at build time. */
const supabaseUrl = () => process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;

/** A setup mistake (missing key, missing tables, …) – the app shows /setup instead of crashing. */
export class DbSetupError extends Error {
  readonly fix: string;
  constructor(fix: string, detail?: string, cause?: unknown) {
    super(`Database setup: ${fix}${detail ? ` (${detail})` : ""}`, { cause });
    this.name = "DbSetupError";
    this.fix = fix;
  }
}

function mode(): "pg" | "api" {
  const url = process.env.DATABASE_URL?.trim();
  if (url && !PLACEHOLDER.test(url)) return "pg";
  if (supabaseUrl() && process.env.SUPABASE_SECRET_KEY?.trim()) return "api";
  throw new DbSetupError(
    "The database is not connected. In .env.local set SUPABASE_SECRET_KEY (Supabase → Project Settings → API Keys → Secret key), then restart the server."
  );
}

/** Send people to the setup page on a setup mistake; rethrow anything else. */
function handle(e: unknown): never {
  if (e instanceof DbSetupError) {
    console.error(e.message);
    redirect("/setup");
  }
  throw e;
}

/** Used by /setup: try one query and report what is wrong, without redirecting. */
export async function checkDatabase(): Promise<{ ok: true; via: string } | { ok: false; fix: string; detail: string }> {
  try {
    const m = mode();
    await ensureAdmin();
    if (m === "api") await apiQuery("SELECT 1 AS ok FROM users LIMIT 1", []);
    else await sqlClient().unsafe("SELECT 1 AS ok FROM users LIMIT 1").catch((e) => { throw explain(e); });
    return { ok: true, via: m === "api" ? "Supabase API (secret key)" : "Direct Postgres (DATABASE_URL)" };
  } catch (e) {
    if (e instanceof DbSetupError) {
      return { ok: false, fix: e.fix, detail: (e.cause as Error | undefined)?.message ?? "" };
    }
    return { ok: false, fix: "Unexpected database error. See the server log.", detail: (e as Error)?.message ?? String(e) };
  }
}

/* ----------------------------- direct Postgres ----------------------------- */

function connect(): Sql {
  return postgres(process.env.DATABASE_URL!.trim(), {
    prepare: false, // required for the Supabase transaction pooler
    max: Number(process.env.DB_POOL_MAX ?? 5),
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
    types: {
      // COUNT(*) / SUM() come back as bigint/numeric – return plain numbers.
      bigint: {
        to: 20,
        from: [20, 1700],
        serialize: (x: number) => String(x),
        parse: (x: string) => Number(x),
      },
    },
  }) as unknown as Sql;
}

const g = globalThis as unknown as { __orvaSql?: Sql; __orvaSeed?: Promise<void> };
function sqlClient(): Sql {
  return (g.__orvaSql ??= connect());
}

const txStore = new AsyncLocalStorage<postgres.TransactionSql<Record<string, never>>>();

/** Replace `?` placeholders (outside quoted strings) using fn(index). */
function placeholders(sql: string, fn: (i: number) => string): string {
  let n = 0;
  let out = "";
  let inQuote = false;
  for (const ch of sql) {
    if (ch === "'") inQuote = !inQuote;
    out += ch === "?" && !inQuote ? fn(n++) : ch;
  }
  return out;
}

const norm = (params: Param[]) =>
  params.map((p) => (p === undefined ? null : typeof p === "boolean" ? (p ? 1 : 0) : p));

/* ------------------------------ Supabase API ------------------------------- */

function literal(v: string | number | null): string {
  if (v === null) return "NULL";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error("Invalid number in query");
    return String(v);
  }
  return `'${v.replace(/\0/g, "").replace(/'/g, "''")}'`;
}

async function apiQuery<T>(text: string, params: (string | number | null)[]): Promise<Rows<T>> {
  let q = placeholders(text.trim(), (i) => literal(params[i] ?? null));
  // The query runs inside a CTE, so writes need RETURNING to report affected rows.
  if (/^(insert|update|delete)\s/i.test(q) && !/\breturning\b/i.test(q)) q += " RETURNING 1 AS _affected";

  const base = supabaseUrl()!.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY!.trim();
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`; // legacy service_role JWT

  const res = await fetch(`${base}/rest/v1/rpc/app_exec`, {
    method: "POST",
    headers,
    body: JSON.stringify({ q }),
    cache: "no-store",
  }).catch((e) => {
    // Only real network failures ("fetch failed"); let Next.js' own aborts pass through.
    if (!(e instanceof TypeError && /fetch failed/i.test(e.message))) throw e;
    throw new DbSetupError(
      "Cannot reach Supabase. Check the internet connection and NEXT_PUBLIC_SUPABASE_URL in .env.local, and that the project is not paused.",
      (e as Error)?.message,
      e
    );
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = new Error(body?.message ?? `Supabase API error ${res.status}`) as Error & { code?: string; status?: number };
    e.code = body?.code;
    e.status = res.status;
    throw explain(e);
  }
  const rows = (Array.isArray(body) ? body : []) as Rows<T>;
  rows.count = rows.length;
  return rows;
}

/* ------------------------------- public API -------------------------------- */

function exec<T>(text: string, params: Param[]): Promise<Rows<T>> {
  return execRaw<T>(text, params).catch(handle);
}

async function execRaw<T>(text: string, params: Param[]): Promise<Rows<T>> {
  await ensureAdmin();
  const values = norm(params);
  if (mode() === "api") return apiQuery<T>(text, values);
  const conn = txStore.getStore() ?? sqlClient();
  try {
    const rows = await conn.unsafe(
      placeholders(text, (i) => `$${i + 1}`),
      values as postgres.ParameterOrJSON<never>[]
    );
    return rows as unknown as Rows<T>;
  } catch (e) {
    throw explain(e);
  }
}

export async function all<T>(sql: string, ...params: Param[]): Promise<T[]> {
  const rows = await exec<T>(sql, params);
  return rows.map((r) => ({ ...r }) as T);
}

export async function get<T>(sql: string, ...params: Param[]): Promise<T | undefined> {
  const rows = await exec<T>(sql, params);
  return rows[0] ? ({ ...rows[0] } as T) : undefined;
}

export async function run(sql: string, ...params: Param[]) {
  let text = sql.trim();
  if (/^insert\s/i.test(text) && !/\breturning\b/i.test(text)) text += " RETURNING id";
  const rows = await exec<{ id?: number }>(text, params);
  return { changes: rows.count, id: Number(rows[0]?.id ?? 0) };
}

/**
 * Run fn in a transaction; all/get/run calls inside it use the same connection.
 * (Over the Supabase API each statement is committed on its own.)
 */
export async function tx<T>(fn: () => Promise<T>): Promise<T> {
  if (txStore.getStore()) return fn();
  let m: "pg" | "api";
  try {
    await ensureAdmin();
    m = mode();
  } catch (e) {
    handle(e);
  }
  if (m === "api") return fn();
  return sqlClient().begin((t) => txStore.run(t, fn)) as Promise<T>;
}

/** First run: create the administrator account from ADMIN_EMAIL / ADMIN_PASSWORD. */
function ensureAdmin(): Promise<void> {
  g.__orvaSeed ??= (async () => {
    const sqlText = `INSERT INTO users (name, email, password_hash, role, created_at)
       SELECT 'Administrator', ?, ?, 'admin', ?
       WHERE NOT EXISTS (SELECT 1 FROM users)`;
    const params = [
      (process.env.ADMIN_EMAIL ?? "admin@company.com").toLowerCase(),
      bcrypt.hashSync(process.env.ADMIN_PASSWORD ?? "admin123", 10),
      nowLocal(),
    ];
    if (mode() === "api") {
      await apiQuery(sqlText, params);
    } else {
      await sqlClient().unsafe(placeholders(sqlText, (i) => `$${i + 1}`), params);
    }
  })().catch((e) => {
    g.__orvaSeed = undefined;
    throw explain(e);
  });
  return g.__orvaSeed;
}

/** Turn common Supabase setup mistakes into a message that says what to do. */
function explain(e: unknown): Error {
  const err = e as { code?: string; message?: string; status?: number };
  const msg = err?.message ?? String(e);
  if (e instanceof DbSetupError) return e;
  const hint =
    err?.code === "42P01" || err?.code === "PGRST205"
      ? "The tables do not exist yet. In Supabase → SQL Editor, run supabase/migrations/20261230000000_init.sql."
      : err?.code === "PGRST202"
        ? "The app_exec function is missing. In Supabase → SQL Editor, run supabase/migrations/20261230010000_app_exec.sql."
        : err?.status === 401 || err?.code === "42501"
          ? "SUPABASE_SECRET_KEY is wrong or is not the secret key. Copy the Secret key (sb_secret_…) from Project Settings → API Keys."
          : err?.code === "28P01" || /password authentication failed/i.test(msg)
            ? "Wrong database password in DATABASE_URL. Reset it in Supabase (Project Settings → Database) and update .env.local."
            : /tenant or user not found/i.test(msg)
              ? "DATABASE_URL points at the wrong project or pooler host. Copy it again from Supabase → Connect → Transaction pooler."
              : err?.code === "ENOTFOUND" || err?.code === "ETIMEDOUT" || err?.code === "CONNECT_TIMEOUT"
                ? "Cannot reach the database host. Use the Transaction pooler string (port 6543) from Supabase → Connect."
                : null;
  return hint ? new DbSetupError(hint, msg, e) : (e as Error);
}
