import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { APP_TIMEZONE } from "@/lib/time";
import { Avatar, Card, OptionBadge, PageHeader, Skeleton } from "@/components/ui";
import { PasswordForm } from "./password-form";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" description="Your account." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Account />
      </Suspense>
    </div>
  );
}

async function Account() {
  const me = await requireUser();
  return (
    <div className="space-y-6">
      <Card title="Profile">
        <div className="flex items-center gap-4">
          <Avatar name={me.name} />
          <div>
            <p className="font-medium">{me.name}</p>
            <p className="text-sm text-ink-2">{me.email}</p>
          </div>
          <div className="ml-auto"><OptionBadge list={ROLES} value={me.role} /></div>
        </div>
        <p className="mt-4 text-xs text-ink-3">Times are shown in {APP_TIMEZONE}. Ask an admin to change your name or email.</p>
      </Card>
      <Card title="Change password">
        <PasswordForm />
      </Card>
    </div>
  );
}
