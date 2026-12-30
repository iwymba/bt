import { Suspense } from "react";
import { Sidebar, SidebarSkeleton } from "@/components/sidebar";
import { requireUser } from "@/lib/auth";
import { get } from "@/lib/db";
import { reminderCounts } from "@/lib/queries";
import { OPEN_INQUIRY_STATUSES } from "@/lib/constants";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Suspense fallback={<SidebarSkeleton />}>
        <SidebarLoader />
      </Suspense>
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-7xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:px-10 lg:py-8">{children}</div>
      </main>
    </div>
  );
}

async function SidebarLoader() {
  const user = await requireUser();
  const ph = OPEN_INQUIRY_STATUSES.map(() => "?").join(",");
  const [r, inq] = await Promise.all([
    reminderCounts(user.id),
    get<{ fresh: number; mine: number }>(
      `SELECT COUNT(*) FILTER (WHERE status = 'new') AS fresh,
              COUNT(*) FILTER (WHERE assigned_to = ? AND status IN (${ph})) AS mine
       FROM inquiries`,
      user.id,
      ...OPEN_INQUIRY_STATUSES
    ).then((x) => x!),
  ]);
  return (
    <Sidebar
      user={{ name: user.name, email: user.email, role: user.role }}
      counts={{ remindersDue: r.overdue + r.today, newInquiries: inq.fresh, myInquiries: inq.mine }}
    />
  );
}
