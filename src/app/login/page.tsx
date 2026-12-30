import type { Metadata } from "next";
import { Suspense } from "react";
import { Bell, Building2, Inbox } from "lucide-react";
import { Logo } from "@/components/sidebar";
import { APP_NAME } from "@/lib/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const FEATURES = [
  { icon: Building2, title: "Client records", text: "Numbers, status and requirements in one place" },
  { icon: Inbox, title: "Inquiry assigning", text: "Hand each inquiry to the right person" },
  { icon: Bell, title: "Call-back reminders", text: "Never miss a promised follow-up" },
];

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-night p-12 text-white lg:flex">
        <Logo inverted />
        <div className="max-w-md">
          <h1 className="font-display text-[2.6rem] font-semibold leading-[1.15] tracking-tight">
            Every client, every call, every follow-up.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/65">
            Log calls and WhatsApp chats, assign incoming inquiries to your team and keep every promised call-back on time.
          </p>
        </div>
        <ul className="grid gap-4 border-t border-white/10 pt-8 xl:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon className="size-5 text-[#7fb2e5]" strokeWidth={1.75} />
              <p className="mt-2 text-sm font-medium">{title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-white/55">{text}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))] sm:px-10">
        <div className="lg:hidden"><Logo /></div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h2 className="font-display text-[1.75rem] font-semibold tracking-tight">Sign in</h2>
            <p className="mt-1.5 text-sm text-ink-2">Use the account your admin created for you.</p>
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>
        </div>
        <p className="text-center text-xs text-ink-3">{APP_NAME}</p>
      </div>
    </div>
  );
}
