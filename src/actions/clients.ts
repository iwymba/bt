"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { get, run, tx } from "@/lib/db";
import { isManager, requireUser } from "@/lib/auth";
import { findClientsByPhone, normalizePhone } from "@/lib/queries";
import { fromInput, nowLocal } from "@/lib/time";
import {
  BUSINESS_STATUSES,
  CALL_OUTCOMES,
  CLIENT_SOURCES,
  CONTACT_METHODS,
  PRIORITIES,
  RETRY_OUTCOMES,
  labelFor,
  values,
} from "@/lib/constants";
import {
  type FormState,
  completeFollowUps,
  defaultRetryTime,
  fail,
  formObject,
  optionalEmail,
  optionalId,
  text,
  upsertFollowUp,
} from "./shared";

const clientSchema = z
  .object({
    company_name: text(200),
    contact_name: text(200),
    phone: text(40),
    whatsapp: text(40),
    whatsapp_same: z.string().optional(),
    email: optionalEmail,
    location: text(200),
    industry: text(120),
    business_status: z.enum(values(BUSINESS_STATUSES)),
    requirements: text(4000),
    contact_method: z.enum(values(CONTACT_METHODS)),
    last_outcome: z.union([z.enum(values(CALL_OUTCOMES)), z.literal("")]).optional(),
    next_action: text(500),
    follow_up_at: z.string().optional(),
    priority: z.enum(values(PRIORITIES)),
    source: z.enum(values(CLIENT_SOURCES)),
    assigned_to: optionalId,
    notes: text(4000),
  })
  .transform((v) => ({
    ...v,
    phone: normalizePhone(v.phone),
    whatsapp: v.whatsapp_same ? normalizePhone(v.phone) : normalizePhone(v.whatsapp),
    last_outcome: v.last_outcome || null,
    follow_up_at: fromInput(v.follow_up_at),
  }))
  .refine((v) => v.phone || v.whatsapp || v.email, {
    path: ["phone"],
    message: "Add at least a phone number, WhatsApp number or email",
  });

function label(v: { company_name: string | null; contact_name: string | null; phone: string | null }) {
  return v.company_name ?? v.contact_name ?? v.phone ?? "client";
}

function refreshAll() {
  revalidatePath("/", "layout");
}

export async function createClient(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = clientSchema.safeParse(formObject(fd));
  if (!parsed.success) return fail(parsed.error);
  const v = parsed.data;
  const now = nowLocal();
  const owner = v.assigned_to ?? me.id;

  // A "no answer" call with no date chosen still gets a "call again" reminder.
  const followUp =
    v.follow_up_at ?? (v.last_outcome && RETRY_OUTCOMES.has(v.last_outcome) ? defaultRetryTime() : null);

  const id = await tx(async () => {
    const { id } = await run(
      `INSERT INTO clients (company_name, contact_name, phone, whatsapp, email, location, industry,
         business_status, requirements, contact_method, last_outcome, next_action, follow_up_at,
         priority, source, assigned_to, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      v.company_name, v.contact_name, v.phone, v.whatsapp, v.email, v.location, v.industry,
      v.business_status, v.requirements, v.contact_method, v.last_outcome, v.next_action, followUp,
      v.priority, v.source, owner, me.id, now, now
    );

    if (v.last_outcome || v.notes) {
      await run(
        `INSERT INTO activities (client_id, user_id, method, outcome, status_to, notes, created_at)
         VALUES (?,?,?,?,?,?,?)`,
        id, me.id, v.contact_method, v.last_outcome, v.business_status, v.notes, now
      );
    }

    if (followUp) {
      const title =
        v.next_action ??
        (v.last_outcome && RETRY_OUTCOMES.has(v.last_outcome)
          ? `Call again – ${labelFor(CALL_OUTCOMES, v.last_outcome).toLowerCase()} last time`
          : "Follow up");
      await upsertFollowUp({ kind: "client", id, userId: owner, dueAt: followUp, title: `${title} · ${label(v)}`, createdBy: me.id });
    }
    return id;
  });

  refreshAll();
  if (fd.get("_intent") === "save_new") {
    return { ok: true, message: `Saved ${label(v)}. Add the next one.` };
  }
  redirect(`/clients/${id}`);
}

export async function updateClient(id: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const existing = await get<{ id: number; follow_up_at: string | null; business_status: string }>(
    "SELECT id, follow_up_at, business_status FROM clients WHERE id = ?",
    id
  );
  if (!existing) return { error: "Client not found." };

  const parsed = clientSchema.safeParse(formObject(fd));
  if (!parsed.success) return fail(parsed.error);
  const v = parsed.data;
  const now = nowLocal();
  const owner = v.assigned_to ?? me.id;

  await tx(async () => {
    await run(
      `UPDATE clients SET company_name=?, contact_name=?, phone=?, whatsapp=?, email=?, location=?, industry=?,
         business_status=?, requirements=?, contact_method=?, next_action=?, follow_up_at=?,
         priority=?, source=?, assigned_to=?, updated_at=? WHERE id=?`,
      v.company_name, v.contact_name, v.phone, v.whatsapp, v.email, v.location, v.industry,
      v.business_status, v.requirements, v.contact_method, v.next_action, v.follow_up_at,
      v.priority, v.source, owner, now, id
    );
    if (existing.business_status !== v.business_status) {
      await run(
        `INSERT INTO activities (client_id, user_id, method, status_to, notes, created_at) VALUES (?,?,?,?,?,?)`,
        id, me.id, "note", v.business_status, "Status changed while editing details", now
      );
    }
    if (v.follow_up_at && v.follow_up_at !== existing.follow_up_at) {
      await upsertFollowUp({
        kind: "client", id, userId: owner, dueAt: v.follow_up_at,
        title: `${v.next_action ?? "Follow up"} · ${label(v)}`, createdBy: me.id,
      });
    }
  });

  refreshAll();
  redirect(`/clients/${id}`);
}

const activitySchema = z
  .object({
    method: z.enum([...values(CONTACT_METHODS), "note"] as [string, ...string[]]),
    outcome: z.union([z.enum(values(CALL_OUTCOMES)), z.literal("")]).optional(),
    status_to: z.union([z.enum(values(BUSINESS_STATUSES)), z.literal("")]).optional(),
    notes: text(4000),
    next_action: text(500),
    follow_up_at: z.string().optional(),
  })
  .transform((v) => ({
    ...v,
    outcome: v.outcome || null,
    status_to: v.status_to || null,
    follow_up_at: fromInput(v.follow_up_at),
  }))
  .refine((v) => v.outcome || v.notes || v.status_to, {
    path: ["notes"],
    message: "Add an outcome, a note or a status change",
  });

export async function logActivity(clientId: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const client = await get<{ id: number; company_name: string | null; contact_name: string | null; phone: string | null; assigned_to: number | null }>(
    "SELECT id, company_name, contact_name, phone, assigned_to FROM clients WHERE id = ?",
    clientId
  );
  if (!client) return { error: "Client not found." };

  const parsed = activitySchema.safeParse(formObject(fd));
  if (!parsed.success) return fail(parsed.error);
  const v = parsed.data;
  const now = nowLocal();
  const retry = v.outcome ? RETRY_OUTCOMES.has(v.outcome) : false;
  const followUp = v.follow_up_at ?? (retry ? defaultRetryTime() : null);
  const closed = v.status_to === "won" || v.status_to === "lost" || v.status_to === "not_interested";

  await tx(async () => {
    await run(
      `INSERT INTO activities (client_id, user_id, method, outcome, status_to, notes, created_at) VALUES (?,?,?,?,?,?,?)`,
      clientId, me.id, v.method, v.outcome, v.status_to, v.notes, now
    );
    await run(
      `UPDATE clients SET
         last_outcome = COALESCE(?, last_outcome),
         contact_method = CASE WHEN ? = 'note' THEN contact_method ELSE ? END,
         business_status = COALESCE(?, business_status),
         next_action = COALESCE(?, next_action),
         follow_up_at = ?,
         updated_at = ?
       WHERE id = ?`,
      v.outcome, v.method, v.method, v.status_to, v.next_action, closed ? null : followUp, now, clientId
    );

    const owner = client.assigned_to ?? me.id;
    if (followUp && !closed) {
      const title = v.next_action ?? (retry ? "Call again" : "Follow up");
      await upsertFollowUp({ kind: "client", id: clientId, userId: owner, dueAt: followUp, title: `${title} · ${label(client)}`, createdBy: me.id });
    } else if (closed || (v.outcome && !retry)) {
      // Contact made (or deal closed) and nothing new scheduled → pending follow-ups are done.
      await completeFollowUps("client", clientId);
    }
  });

  refreshAll();
  return { ok: true, message: retry && !v.follow_up_at ? "Logged. Reminder set to call again tomorrow 10:00 AM." : "Activity logged." };
}

/** Used by the client & inquiry forms to warn about numbers already in the system. */
export async function checkDuplicatePhone(phone: string, excludeId?: number) {
  await requireUser();
  const clients = await findClientsByPhone(phone, excludeId);
  return clients.map((c) => ({
    id: c.id,
    label: c.company_name ?? c.contact_name ?? c.phone ?? `Client #${c.id}`,
    status: labelFor(BUSINESS_STATUSES, c.business_status),
  }));
}

export async function quickStatus(clientId: number, status: string) {
  const me = await requireUser();
  if (!values(BUSINESS_STATUSES).includes(status)) return;
  const now = nowLocal();
  await run("UPDATE clients SET business_status = ?, updated_at = ? WHERE id = ?", status, now, clientId);
  await run(
    "INSERT INTO activities (client_id, user_id, method, status_to, created_at) VALUES (?,?,?,?,?)",
    clientId, me.id, "note", status, now
  );
  refreshAll();
}

export async function deleteClient(clientId: number) {
  const me = await requireUser();
  if (!isManager(me)) throw new Error("Only managers can delete clients.");
  await run("DELETE FROM clients WHERE id = ?", clientId);
  refreshAll();
  redirect("/clients");
}
