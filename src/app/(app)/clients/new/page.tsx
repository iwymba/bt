import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { listUsers } from "@/lib/queries";
import { createClient } from "@/actions/clients";
import { PageHeader, Skeleton } from "@/components/ui";
import { ClientForm } from "../client-form";

export const metadata = { title: "Add client" };

export default function NewClientPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Add client"
        description="Record a client you called, messaged or met. Use “Save & add another” to enter several quickly."
        back={{ href: "/clients", label: "Clients" }}
      />
      <Suspense fallback={<Skeleton className="h-[640px]" />}>
        <NewClientForm />
      </Suspense>
    </div>
  );
}

async function NewClientForm() {
  const me = await requireUser();
  return <ClientForm action={createClient} users={await listUsers()} meId={me.id} />;
}
