import Link from "next/link";
import clsx from "clsx";
import type { ReactNode } from "react";
import { type Option, type Tone, optionFor } from "@/lib/constants";

export const cn = clsx;

/* ---------------------------------------------------------------- badge */

const TONES: Record<Tone, string> = {
  gray: "bg-gray-100 text-gray-700 ring-gray-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  teal: "bg-teal-50 text-teal-700 ring-teal-200",
  orange: "bg-orange-50 text-orange-700 ring-orange-200",
};
const DOTS: Record<Tone, string> = {
  gray: "bg-gray-400", blue: "bg-blue-500", green: "bg-emerald-500", amber: "bg-amber-500",
  red: "bg-red-500", violet: "bg-violet-500", teal: "bg-teal-500", orange: "bg-orange-500",
};

export function Badge({ tone = "gray", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        TONES[tone],
        className
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", DOTS[tone])} />
      {children}
    </span>
  );
}

export function OptionBadge({ list, value }: { list: Option[]; value: string | null | undefined }) {
  if (!value) return <span className="text-ink-3">—</span>;
  const o = optionFor(list, value);
  return <Badge tone={o?.tone ?? "gray"}>{o?.label ?? value.replace(/_/g, " ")}</Badge>;
}

/* ---------------------------------------------------------------- layout */

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="-ml-1 mb-1 inline-flex min-h-9 items-center gap-1 px-1 text-sm text-ink-3 hover:text-ink">
            ← {back.label}
          </Link>
        )}
        <h1 className="font-display text-[1.625rem] font-semibold leading-tight tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className, bodyClassName }: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("card", className)}>
      {(title || actions) && (
        <div className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {actions}
        </div>
      )}
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 grid size-11 place-items-center rounded-full bg-page text-ink-3">{icon}</div>}
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-ink-2">{children}</div>}
    </div>
  );
}

/** Stat tile: label · value · optional hint. Proportional figures for big numbers. */
export function Stat({ label, value, hint, href, tone }: {
  label: string;
  value: number | string;
  hint?: ReactNode;
  href?: string;
  tone?: "default" | "alert";
}) {
  const body = (
    <>
      <p className="text-xs font-medium text-ink-2 sm:text-sm">{label}</p>
      <p className={cn("mt-1 font-display text-2xl font-semibold tracking-tight sm:text-[2rem]", tone === "alert" && Number(value) > 0 && "text-alert")}>
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
      {hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="card block p-4 transition hover:border-line-strong hover:shadow-md active:bg-page sm:p-5">{body}</Link>
  ) : (
    <div className="card p-4 sm:p-5">{body}</div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-black/[0.06]", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div className="card overflow-hidden">
      <Skeleton className="m-4 h-9 w-80" />
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex gap-4 border-t border-line px-4 py-4">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/5" />
          <Skeleton className="h-4 w-1/6" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  );
}

export function Avatar({ name, size = "md" }: { name: string | null | undefined; size?: "sm" | "md" }) {
  const initials = (name ?? "?")
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      title={name ?? undefined}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand",
        size === "sm" ? "size-6 text-[10px]" : "size-8 text-xs"
      )}
    >
      {initials}
    </span>
  );
}

export function Pagination({ page, pages, total, makeHref }: {
  page: number;
  pages: number;
  total: number;
  makeHref: (p: number) => string;
}) {
  if (pages <= 1) return <p className="px-4 py-3 text-xs text-ink-3">{total} record{total === 1 ? "" : "s"}</p>;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
      <span className="text-xs text-ink-3">{total} records · page {page} of {pages}</span>
      <div className="flex gap-2">
        {page > 1 && <Link className="btn-secondary btn-sm" href={makeHref(page - 1)}>Previous</Link>}
        {page < pages && <Link className="btn-secondary btn-sm" href={makeHref(page + 1)}>Next</Link>}
      </div>
    </div>
  );
}
