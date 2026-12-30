import { getCurrentUser } from "@/lib/auth";
import { all } from "@/lib/db";
import {
  BUSINESS_STATUSES,
  CALL_OUTCOMES,
  CLIENT_SOURCES,
  CONTACT_METHODS,
  PRIORITIES,
  labelFor,
} from "@/lib/constants";
import { todayLocal } from "@/lib/time";

type Row = Record<string, string | number | null>;

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  // Stop spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const rows = await all<Row>(
    `SELECT c.*, u.name AS assigned_name FROM clients c
     LEFT JOIN users u ON u.id = c.assigned_to ORDER BY c.created_at DESC`
  );

  const columns: [string, (r: Row) => unknown][] = [
    ["ID", (r) => r.id],
    ["Company", (r) => r.company_name],
    ["Client name", (r) => r.contact_name],
    ["Mobile", (r) => r.phone],
    ["WhatsApp", (r) => r.whatsapp],
    ["Email", (r) => r.email],
    ["Location", (r) => r.location],
    ["Industry", (r) => r.industry],
    ["Business status", (r) => labelFor(BUSINESS_STATUSES, r.business_status as string)],
    ["Requirements", (r) => r.requirements],
    ["Reached via", (r) => labelFor(CONTACT_METHODS, r.contact_method as string)],
    ["Last outcome", (r) => (r.last_outcome ? labelFor(CALL_OUTCOMES, r.last_outcome as string) : "")],
    ["Next action", (r) => r.next_action],
    ["Follow-up", (r) => (r.follow_up_at ? String(r.follow_up_at).replace("T", " ").slice(0, 16) : "")],
    ["Priority", (r) => labelFor(PRIORITIES, r.priority as string)],
    ["Source", (r) => labelFor(CLIENT_SOURCES, r.source as string)],
    ["Owner", (r) => r.assigned_name],
    ["Created", (r) => String(r.created_at).replace("T", " ").slice(0, 16)],
  ];

  const lines = [
    columns.map(([h]) => csvCell(h)).join(","),
    ...rows.map((r) => columns.map(([, f]) => csvCell(f(r))).join(",")),
  ];

  // BOM so Excel opens UTF-8 (Sinhala/Tamil names) correctly.
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clients-${todayLocal()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
