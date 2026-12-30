import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { Logo } from "@/components/sidebar";
import { checkDatabase } from "@/lib/db";

export const metadata: Metadata = { title: "Database setup", robots: { index: false } };

const STEPS = [
  <>In Supabase, open <b>SQL Editor</b> and run each file in <code>supabase/migrations/</code>, in order.</>,
  <>Go to <b>Project Settings → API Keys → Secret keys</b> and copy the key that starts with <code>sb_secret_</code>.</>,
  <>In <code>.env.local</code> set <code>SUPABASE_SECRET_KEY=</code> to that key (server only, never <code>NEXT_PUBLIC_</code>).</>,
  <>Restart the server (<code>npm run dev</code>), then reload this page.</>,
];

async function Status() {
  await connection(); // check on every visit, never at build time
  const result = await checkDatabase();

  if (result.ok) {
    return (
      <div className="card p-5">
        <p className="flex items-center gap-2 font-medium text-brand">
          <CheckCircle2 className="size-5" /> Database connected
        </p>
        <p className="mt-1 text-sm text-ink-2">Connected through {result.via}.</p>
        <Link href="/login" className="btn btn-primary mt-4 w-full sm:w-auto">Go to sign in</Link>
      </div>
    );
  }

  return (
    <>
      <div className="card border-alert/25 bg-alert-soft p-5">
        <p className="flex items-center gap-2 font-medium text-alert">
          <AlertTriangle className="size-5" /> The database is not ready
        </p>
        <p className="mt-2 text-sm text-ink">{result.fix}</p>
        {result.detail && <p className="mt-2 break-words font-mono text-xs text-ink-3">{result.detail}</p>}
      </div>
      <div className="card mt-4 p-5">
        <h2 className="font-medium">How to connect Supabase</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink-2 [&_code]:rounded [&_code]:bg-brand-soft [&_code]:px-1 [&_code]:text-ink">
          {STEPS.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      </div>
    </>
  );
}

export default function SetupPage() {
  return (
    <div className="min-h-dvh bg-surface px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))] sm:px-6">
      <div className="mx-auto max-w-xl">
        <Logo />
        <h1 className="mt-8 font-display text-[1.625rem] font-semibold tracking-tight sm:text-3xl">Database setup</h1>
        <p className="mt-1 text-sm text-ink-2">This page checks the connection to Supabase each time you open it.</p>
        <div className="mt-6">
          <Suspense fallback={<div className="card p-5 text-sm text-ink-3">Checking the connection…</div>}>
            <Status />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
