import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getClient, listUsers } from "@/lib/queries";
import { updateClient } from "@/actions/clients";
import { PageHeader, Skeleton } from "@/components/ui";
import { ClientForm } from "../../client-form";

export const metadata = { title: "Edit client" };

export default function EditClientPage({ params }: PageProps<"/clients/[id]/edit">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<Skeleton className="h-[640px]" />}>
        <EditClient params={params} />
      </Suspense>
    </div>
  );
}

async function EditClient({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const client = await getClient(Number(id));
  if (!client) notFound();
  const title = client.company_name ?? client.contact_name ?? client.phone ?? "client";
  return (
    <>
      <PageHeader title={`Edit ${title}`} back={{ href: `/clients/${client.id}`, label: title }} />
      <ClientForm action={updateClient.bind(null, client.id)} users={await listUsers(true)} meId={me.id} client={client} />
    </>
  );
}
