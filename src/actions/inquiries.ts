"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { get, run, tx } from "@/lib/db";
import { isManager, requireUser } from "@/lib/auth";
import { normalizePhone, type Inquiry } from "@/lib/queries";
import { addHours, fromInput, nowLocal } from "@/lib/time";
import {
  CALL_OUTCOMES,
  CONTACT_METHODS,
  INQUIRY_CHANNELS,
  PRIORITIES,
  RETRY_OUTCOMES,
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

const refreshAll = () => revalidatePath("/", "layout");

function inquiryLabel(i: { name: string | null; company: string | null; phone: string | null }) {
  return i.name ?? i.company ?? i.phone ?? "inquiry";
}

const inquirySchema = z
  .object({
    phone: text(40),
    name: text(200),
    email: optionalEmail,
    company: text(200),
    channel: z.enum(values(INQUIRY_CHANNELS)),
    interest: text(200),
    message: z.string().trim().min(3, "Describe what they asked for").max(4000),
    priority: z.enum(values(PRIORITIES)),
    assigned_to: optionalId,
    due_at: z.string().optional(),
  })
  .transform((v) => ({ ...v, phone: normalizePhone(v.phone), due_at: fromInput(v.due_at) }))
  .refine((v) => v.phone || v.email, { path: ["phone"], message: "Add a phone/WhatsApp number or an email" });

export async function createInquiry(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = inquirySchema.safeParse(formObject(fd));
  if (!parsed.success) return fail(parsed.error);
  const v = parsed.data;
  const now = nowLocal();

  const id = await tx(async () => {
    const { id } = await run(
      `INSERT INTO inquiries (phone, name, email, company, channel, interest, message, status, priority,
         assigned_to, assigned_by, assigned_at, due_at, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      v.phone, v.name, v.email, v.company, v.channel, v.interest, v.message,
      v.assigned_to ? "assigned" : "new", v.priority,
      v.assigned_to, v.assigned_to ? me.id : null, v.assigned_to ? now : null,
      v.due_at, me.id, now, now
    );
    await run(
      "INSERT INTO inquiry_updates (inquiry_id, user_id, kind, notes, created_at) VALUES (?,?,?,?,?)",
      id, me.id, "created", null, now
    );
    if (v.assigned_to) await assignInternal(id, v.assigned_to, me.id, v.due_at, null, v);
    return id;
  });

  refreshAll();
  if (fd.get("_intent") === "save_new") return { ok: true, message: "Inquiry saved. Add the next one." };
  redirect(`/inquiries/${id}`);
}

async function assignInternal(
  id: number,
  userId: number,
  byId: number,
  dueAt: string | null,
  note: string | null,
  inq: { name: string | null; company: string | null; phone: string | null; interest?: string | null }
) {
  const now = nowLocal();
  const due = dueAt ?? addHours(now, 2);
  await run(
    `UPDATE inquiries SET assigned_to = ?, assigned_by = ?, assigned_at = ?, due_at = ?,
       status = CASE WHEN status = 'new' THEN 'assigned' ELSE status END, updated_at = ?
     WHERE id = ?`,
    userId, byId, now, due, now, id
  );
  const assignee = await get<{ name: string }>("SELECT name FROM users WHERE id = ?", userId);
  await run(
    "INSERT INTO inquiry_updates (inquiry_id, user_id, kind, notes, created_at) VALUES (?,?,?,?,?)",
    id, byId, "assigned", `Assigned to ${assignee?.name ?? "employee"}${note ? ` — ${note}` : ""}`, now
  );
  // Move any open reminder to the new assignee, or create one.
  await run("UPDATE reminders SET done = 1, done_at = ? WHERE inquiry_id = ? AND done = 0 AND user_id != ?", now, id, userId);
  await upsertFollowUp({
    kind: "inquiry",
    id,
    userId,
    dueAt: due,
    title: `Contact new inquiry · ${inquiryLabel(inq)}${inq.interest ? ` (${inq.interest})` : ""}`,
    createdBy: byId,
  });
}

export async function assignInquiry(id: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const inq = await get<Inquiry>("SELECT * FROM inquiries WHERE id = ?", id);
  if (!inq) return { error: "Inquiry not found." };
  const userId = Number(fd.get("assigned_to"));
  if (!userId) return { fieldErrors: { assigned_to: ["Choose an employee"] } };
  const target = await get<{ id: number }>("SELECT id FROM users WHERE id = ? AND active = 1", userId);
  if (!target) return { fieldErrors: { assigned_to: ["Employee not found"] } };

  const note = String(fd.get("note") ?? "").trim() || null;
  await tx(async () => await assignInternal(id, userId, me.id, fromInput(String(fd.get("due_at") ?? "")), note, inq));
  refreshAll();
  return { ok: true, message: "Assigned. A reminder was added to their list." };
}

export async function takeInquiry(id: number) {
  const me = await requireUser();
  const inq = await get<Inquiry>("SELECT * FROM inquiries WHERE id = ?", id);
  if (!inq) return;
  await tx(async () => await assignInternal(id, me.id, me.id, null, "picked up by themselves", inq));
  refreshAll();
}

const contactSchema = z
  .object({
    method: z.enum(values(CONTACT_METHODS)),
    outcome: z.enum(values(CALL_OUTCOMES)),
    status: z.enum(["contacted", "qualified", "closed"]),
    notes: text(4000),
    follow_up_at: z.string().optional(),
  })
  .transform((v) => ({ ...v, follow_up_at: fromInput(v.follow_up_at) }));

export async function logInquiryContact(id: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const inq = await get<Inquiry>("SELECT * FROM inquiries WHERE id = ?", id);
  if (!inq) return { error: "Inquiry not found." };
  const parsed = contactSchema.safeParse(formObject(fd));
  if (!parsed.success) return fail(parsed.error);
  const v = parsed.data;
  const now = nowLocal();
  const retry = RETRY_OUTCOMES.has(v.outcome);
  const status = retry && v.status === "contacted" ? inq.status : v.status;
  const followUp = v.follow_up_at ?? (retry ? defaultRetryTime() : null);

  await tx(async () => {
    await run(
      `INSERT INTO inquiry_updates (inquiry_id, user_id, kind, method, outcome, notes, created_at)
       VALUES (?,?,?,?,?,?,?)`,
      id, me.id, "contact", v.method, v.outcome, v.notes, now
    );
    await run(
      `UPDATE inquiries SET status = ?, assigned_to = COALESCE(assigned_to, ?), updated_at = ? WHERE id = ?`,
      status === "new" ? "assigned" : status, me.id, now, id
    );
    const owner = inq.assigned_to ?? me.id;
    if (status === "closed") await completeFollowUps("inquiry", id);
    else if (followUp)
      await upsertFollowUp({
        kind: "inquiry", id, userId: owner, dueAt: followUp,
        title: `${retry ? "Call again" : "Follow up"} · ${inquiryLabel(inq)}`, createdBy: me.id,
      });
    else await completeFollowUps("inquiry", id);
  });

  refreshAll();
  return {
    ok: true,
    message: retry && !v.follow_up_at ? "Logged. Reminder set to try again tomorrow 10:00 AM." : "Contact logged.",
  };
}

/** Turn an inquiry into a client record (or link it to an existing client). */
export async function convertInquiry(id: number, fd: FormData) {
  const me = await requireUser();
  const inq = await get<Inquiry>("SELECT * FROM inquiries WHERE id = ?", id);
  if (!inq) return;
  const now = nowLocal();
  const existingId = Number(fd.get("existing_client_id")) || null;

  const clientId = await tx(async () => {
    let clientId = existingId;
    if (!clientId) {
      const requirements = [inq.interest, inq.message].filter(Boolean).join(" — ");
      clientId = (await run(
        `INSERT INTO clients (company_name, contact_name, phone, whatsapp, email, business_status, requirements,
           contact_method, priority, source, assigned_to, created_by, inquiry_id, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        inq.company, inq.name, inq.phone, inq.channel === "whatsapp" ? inq.phone : null, inq.email,
        "interested", requirements,
        inq.channel === "whatsapp" ? "whatsapp" : inq.channel === "email" ? "email" : "phone",
        inq.priority, "inquiry", inq.assigned_to ?? me.id, me.id, id, now, now
      )).id;
    }
    await run(
      `INSERT INTO activities (client_id, user_id, method, status_to, notes, created_at) VALUES (?,?,?,?,?,?)`,
      clientId, me.id, "note", existingId ? null : "interested",
      `Converted from inquiry #${id}${inq.interest ? ` (${inq.interest})` : ""}: ${inq.message}`, now
    );
    await run("UPDATE inquiries SET status = 'converted', client_id = ?, updated_at = ? WHERE id = ?", clientId, now, id);
    await run(
      "INSERT INTO inquiry_updates (inquiry_id, user_id, kind, notes, created_at) VALUES (?,?,?,?,?)",
      id, me.id, "converted", existingId ? "Linked to existing client" : "Converted to a new client", now
    );
    await completeFollowUps("inquiry", id);
    return clientId;
  });

  refreshAll();
  redirect(`/clients/${clientId}`);
}

export async function reopenInquiry(id: number) {
  const me = await requireUser();
  const now = nowLocal();
  await run(
    "UPDATE inquiries SET status = CASE WHEN assigned_to IS NULL THEN 'new' ELSE 'assigned' END, updated_at = ? WHERE id = ?",
    now, id
  );
  await run(
    "INSERT INTO inquiry_updates (inquiry_id, user_id, kind, notes, created_at) VALUES (?,?,?,?,?)",
    id, me.id, "reopened", null, now
  );
  refreshAll();
}

export async function deleteInquiry(id: number) {
  const me = await requireUser();
  if (!isManager(me)) throw new Error("Only managers can delete inquiries.");
  await run("DELETE FROM inquiries WHERE id = ?", id);
  refreshAll();
  redirect("/inquiries");
}
