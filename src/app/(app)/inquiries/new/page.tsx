import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { listUsers } from "@/lib/queries";
import { PageHeader, Skeleton } from "@/components/ui";
import { InquiryForm } from "../inquiry-form";

export const metadata = { title: "Log inquiry" };

export default function NewInquiryPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Log an inquiry"
        description="Someone asked about a product or service? Record it here and assign an employee to reach them."
        back={{ href: "/inquiries", label: "Inquiries" }}
      />
      <Suspense fallback={<Skeleton className="h-[640px]" />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  const me = await requireUser();
  return <InquiryForm users={await listUsers()} meId={me.id} />;
}
