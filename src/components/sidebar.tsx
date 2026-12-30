"use client";

import Link from "next/link";
import Form from "next/form";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import {
  Bell,
  Building2,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { logout } from "@/actions/auth";
import { COMPANY } from "@/lib/brand";
import { Avatar, cn } from "./ui";

export { COMPANY };

type Props = {
  user: { name: string; email: string; role: string };
  counts: { remindersDue: number; newInquiries: number; myInquiries: number };
};

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg font-display text-[15px] font-semibold",
          inverted ? "bg-white text-night" : "bg-brand text-white"
        )}
      >
        {COMPANY.slice(0, 1)}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-display text-[17px] font-semibold tracking-tight">{COMPANY}</span>
        <span className={cn("block truncate text-[11px]", inverted ? "text-white/60" : "text-ink-3")}>Business Manager</span>
      </span>
    </span>
  );
}

export function Sidebar({ user, counts }: Props) {
  const [drawer, setDrawer] = useState(false);
  const [addSheet, setAddSheet] = useState(false);
  const pathname = usePathname();
  const isManager = user.role === "admin" || user.role === "manager";

  // Close overlays whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setDrawer(false);
    setAddSheet(false);
  }

  useEffect(() => {
    if (!drawer && !addSheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawer(false);
        setAddSheet(false);
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [drawer, addSheet]);

  const nav = [
    { href: "/", label: "Dashboard", short: "Home", icon: LayoutDashboard },
    { href: "/clients", label: "Clients", short: "Clients", icon: Building2 },
    { href: "/inquiries", label: "Inquiries", short: "Inquiries", icon: Inbox, badge: counts.newInquiries, hint: "new" },
    { href: "/reminders", label: "Reminders", short: "Reminders", icon: Bell, badge: counts.remindersDue, hint: "due" },
    ...(isManager ? [{ href: "/team", label: "Team", short: "Team", icon: Users }] : []),
    { href: "/settings", label: "Settings", short: "Settings", icon: Settings },
  ];

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const searchBox = (
    <Form action="/clients" className="px-3 pb-3">
      <label className="relative block">
        <span className="sr-only">Search clients</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
        <input name="q" type="search" placeholder="Search name or phone…" className="input pl-9" />
      </label>
    </Form>
  );

  const navList = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Main">
      {nav.map((item) => {
        const Icon = item.icon;
        const isActive = active(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition lg:min-h-9",
              isActive ? "bg-brand-soft text-brand" : "text-ink-2 hover:bg-black/[0.04] hover:text-ink"
            )}
          >
            <Icon className="size-4 shrink-0" strokeWidth={isActive ? 2.25 : 2} />
            <span className="flex-1">{item.label}</span>
            {!!item.badge && (
              <span
                title={`${item.badge} ${item.hint}`}
                className="min-w-5 rounded-full bg-alert px-1.5 py-px text-center text-[11px] font-semibold tabular-nums text-white"
              >
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const mineNotice = counts.myInquiries > 0 && (
    <Link
      href="/inquiries?tab=mine"
      className="mx-3 mb-3 flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2.5 text-xs text-ink-2 hover:border-line-strong hover:text-ink"
    >
      <span className="size-1.5 shrink-0 rounded-full bg-alert" aria-hidden />
      <span>
        <b className="text-ink">{counts.myInquiries}</b> inquir{counts.myInquiries === 1 ? "y" : "ies"} assigned to you
      </span>
    </Link>
  );

  const userFooter = (
    <div className="flex items-center gap-3 border-t border-line px-4 py-3">
      <Avatar name={user.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs capitalize text-ink-3">{user.role}</p>
      </div>
      <form action={logout}>
        <button className="btn-ghost !min-h-10 !px-2.5" title="Sign out" aria-label="Sign out">
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );

  // Bottom tab bar on phones: 4 destinations + a central "Add" button.
  const tabs = nav.slice(0, 4);

  return (
    <>
      {/* ---------- Mobile top bar ---------- */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-2">
          <button className="btn-ghost !px-2.5" onClick={() => setDrawer(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <Link href="/" aria-label="Dashboard"><Logo /></Link>
          <Link href="/clients" className="btn-ghost !px-2.5" aria-label="Search clients">
            <Search className="size-5" />
          </Link>
        </div>
      </header>

      {/* ---------- Mobile bottom tab bar ---------- */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-safe backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5">
          {tabs.slice(0, 2).map((t) => <Tab key={t.href} item={t} active={active(t.href)} />)}
          <div className="grid place-items-center">
            <button
              onClick={() => setAddSheet(true)}
              aria-label="Add new"
              className="grid size-12 place-items-center rounded-full bg-brand text-white shadow-md shadow-brand/30 transition active:scale-95"
            >
              <Plus className="size-6" />
            </button>
          </div>
          {tabs.slice(2, 4).map((t) => <Tab key={t.href} item={t} active={active(t.href)} />)}
        </div>
      </nav>

      {/* ---------- Quick add sheet ---------- */}
      {addSheet && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Add new">
          <div className="absolute inset-0 bg-night/40" onClick={() => setAddSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" aria-hidden />
            <p className="mb-3 px-1 font-display text-lg font-semibold">Add new</p>
            <div className="grid gap-2">
              <SheetLink href="/clients/new" icon={<UserPlus className="size-5" />} title="Client" text="Someone you called, messaged or met" />
              <SheetLink href="/inquiries/new" icon={<Inbox className="size-5" />} title="Inquiry" text="A customer asked about a product" />
              <SheetLink href="/reminders" icon={<Bell className="size-5" />} title="Reminder" text="Call someone back later" />
            </div>
            <button className="btn-secondary mt-3 w-full" onClick={() => setAddSheet(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* ---------- Mobile drawer ---------- */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-night/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[85%] max-w-80 flex-col bg-surface pt-[env(safe-area-inset-top)] shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3">
              <Logo />
              <button className="btn-ghost !px-2.5" onClick={() => setDrawer(false)} aria-label="Close menu">
                <X className="size-5" />
              </button>
            </div>
            {searchBox}
            {navList}
            {mineNotice}
            <div className="pb-safe">{userFooter}</div>
          </aside>
        </div>
      )}

      {/* ---------- Desktop sidebar ---------- */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <Link href="/" className="px-5 pb-5 pt-5"><Logo /></Link>
        {searchBox}
        <div className="grid grid-cols-2 gap-2 px-3 pb-4">
          <Link href="/clients/new" className="btn-primary btn-sm">
            <Plus className="size-3.5" /> Client
          </Link>
          <Link href="/inquiries/new" className="btn-secondary btn-sm">
            <Plus className="size-3.5" /> Inquiry
          </Link>
        </div>
        {navList}
        {mineNotice}
        {userFooter}
      </aside>
    </>
  );
}

function Tab({ item, active }: { item: { href: string; short: string; icon: typeof Bell; badge?: number }; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition",
        active ? "text-brand" : "text-ink-3 active:text-ink"
      )}
    >
      <span className="relative">
        <Icon className="size-[22px]" strokeWidth={active ? 2.25 : 1.75} />
        {!!item.badge && (
          <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-alert px-1 text-center text-[10px] font-semibold leading-4 tabular-nums text-white ring-2 ring-surface">
            {item.badge > 99 ? "99+" : item.badge}
          </span>
        )}
      </span>
      {item.short}
    </Link>
  );
}

function SheetLink({ href, icon, title, text }: { href: string; icon: ReactNode; title: string; text: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-xl border border-line p-3 transition active:bg-page">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-ink-2">{text}</span>
      </span>
    </Link>
  );
}

export function SidebarSkeleton() {
  return (
    <>
      <header className="sticky top-0 z-30 h-14 border-b border-line bg-surface lg:hidden" />
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-line bg-surface lg:block" />
    </>
  );
}
