import { all, get } from "./db";
import { addDays, nowLocal, todayLocal } from "./time";
import { OPEN_INQUIRY_STATUSES } from "./constants";

/* ------------------------------------------------------------------ types */

export type UserLite = { id: number; name: string; role: string; active: number };

export type Client = {
  id: number;
  company_name: string | null;
  contact_name: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  location: string | null;
  industry: string | null;
  business_status: string;
  requirements: string | null;
  contact_method: string;
  last_outcome: string | null;
  next_action: string | null;
  follow_up_at: string | null;
  priority: string;
  source: string;
  assigned_to: number | null;
  created_by: number | null;
  inquiry_id: number | null;
  created_at: string;
  updated_at: string;
  assigned_name: string | null;
  created_name: string | null;
};

export type Activity = {
  id: number;
  client_id: number;
  user_id: number | null;
  method: string;
  outcome: string | null;
  status_to: string | null;
  notes: string | null;
  created_at: string;
  user_name: string | null;
  client_label?: string | null;
};

export type Inquiry = {
  id: number;
  phone: string | null;
  name: string | null;
  email: string | null;
  company: string | null;
  channel: string;
  interest: string | null;
  message: string;
  status: string;
  priority: string;
  assigned_to: number | null;
  assigned_by: number | null;
  assigned_at: string | null;
  due_at: string | null;
  created_by: number | null;
  client_id: number | null;
  created_at: string;
  updated_at: string;
  assigned_name: string | null;
  assigned_by_name: string | null;
  created_name: string | null;
};

export type InquiryUpdate = {
  id: number;
  inquiry_id: number;
  user_id: number | null;
  kind: string;
  method: string | null;
  outcome: string | null;
  notes: string | null;
  created_at: string;
  user_name: string | null;
};

export type Reminder = {
  id: number;
  user_id: number;
  client_id: number | null;
  inquiry_id: number | null;
  title: string;
  due_at: string;
  done: number;
  done_at: string | null;
  created_at: string;
  user_name: string | null;
  client_label: string | null;
  client_phone: string | null;
  inquiry_label: string | null;
  inquiry_phone: string | null;
};

/* ---------------------------------------------------------------- helpers */

export function normalizePhone(v: string | null | undefined): string | null {
  if (!v) return null;
  const cleaned = v.replace(/[^\d+]/g, "");
  return cleaned.length ? cleaned : null;
}

/** Match phone numbers on their last 9 digits so "+94 71…" and "071…" are the same. */
function phoneTail(v: string): string {
  return v.replace(/\D/g, "").slice(-9);
}

export const PAGE_SIZE = 25;

/* ---------------------------------------------------------------- users */

export async function listUsers(includeInactive = false): Promise<UserLite[]> {
  return all<UserLite>(
    `SELECT id, name, role, active FROM users ${includeInactive ? "" : "WHERE active = 1"} ORDER BY name`
  );
}

export type TeamMember = UserLite & {
  email: string;
  phone: string | null;
  created_at: string;
  clients: number;
  open_inquiries: number;
  activities_7d: number;
  overdue: number;
  won: number;
};

export async function listTeam(): Promise<TeamMember[]> {
  const now = nowLocal();
  const weekAgo = addDays(now, -7);
  return all<TeamMember>(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.active, u.created_at,
       (SELECT COUNT(*) FROM clients c WHERE c.assigned_to = u.id) AS clients,
       (SELECT COUNT(*) FROM clients c WHERE c.assigned_to = u.id AND c.business_status = 'won') AS won,
       (SELECT COUNT(*) FROM inquiries i WHERE i.assigned_to = u.id AND i.status IN (${OPEN_INQUIRY_STATUSES.map(() => "?").join(",")})) AS open_inquiries,
       (SELECT COUNT(*) FROM activities a WHERE a.user_id = u.id AND a.created_at >= ?) AS activities_7d,
       (SELECT COUNT(*) FROM reminders r WHERE r.user_id = u.id AND r.done = 0 AND r.due_at < ?) AS overdue
     FROM users u ORDER BY u.active DESC, u.name`,
    ...OPEN_INQUIRY_STATUSES,
    weekAgo,
    now
  );
}

/* ---------------------------------------------------------------- clients */

const CLIENT_SELECT = `
  SELECT c.*, au.name AS assigned_name, cu.name AS created_name
  FROM clients c
  LEFT JOIN users au ON au.id = c.assigned_to
  LEFT JOIN users cu ON cu.id = c.created_by`;

export type ClientFilters = {
  q?: string;
  status?: string;
  method?: string;
  priority?: string;
  assigned?: string; // user id | "me" | "none"
  followup?: string; // overdue | today | week
  page?: number;
};

export async function listClients(f: ClientFilters, meId: number) {
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (f.q) {
    const like = `%${f.q.trim()}%`;
    const tail = phoneTail(f.q);
    where.push(
      `(c.company_name ILIKE ? OR c.contact_name ILIKE ? OR c.email ILIKE ? OR c.location ILIKE ? OR c.requirements ILIKE ?` +
        (tail.length >= 4 ? ` OR c.phone ILIKE ? OR c.whatsapp ILIKE ?` : "") +
        `)`
    );
    params.push(like, like, like, like, like);
    if (tail.length >= 4) params.push(`%${tail}%`, `%${tail}%`);
  }
  if (f.status) { where.push("c.business_status = ?"); params.push(f.status); }
  if (f.method) { where.push("c.contact_method = ?"); params.push(f.method); }
  if (f.priority) { where.push("c.priority = ?"); params.push(f.priority); }
  if (f.assigned === "me") { where.push("c.assigned_to = ?"); params.push(meId); }
  else if (f.assigned === "none") where.push("c.assigned_to IS NULL");
  else if (f.assigned && /^\d+$/.test(f.assigned)) { where.push("c.assigned_to = ?"); params.push(Number(f.assigned)); }

  const now = nowLocal();
  if (f.followup === "overdue") { where.push("c.follow_up_at IS NOT NULL AND c.follow_up_at < ?"); params.push(now); }
  if (f.followup === "today") { where.push("substr(c.follow_up_at,1,10) = ?"); params.push(todayLocal()); }
  if (f.followup === "week") { where.push("c.follow_up_at >= ? AND c.follow_up_at < ?"); params.push(now, addDays(now, 7)); }

  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const total = (await get<{ n: number }>(`SELECT COUNT(*) AS n FROM clients c ${w}`, ...params))!.n;
  const page = Math.max(1, f.page ?? 1);
  const rows = await all<Client>(
    `${CLIENT_SELECT} ${w}
     ORDER BY CASE WHEN c.follow_up_at IS NULL THEN 1 ELSE 0 END, c.follow_up_at, c.updated_at DESC
     LIMIT ? OFFSET ?`,
    ...params,
    PAGE_SIZE,
    (page - 1) * PAGE_SIZE
  );
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getClient(id: number) {
  return get<Client>(`${CLIENT_SELECT} WHERE c.id = ?`, id);
}

export async function getClientActivities(clientId: number) {
  return all<Activity>(
    `SELECT a.*, u.name AS user_name FROM activities a
     LEFT JOIN users u ON u.id = a.user_id
     WHERE a.client_id = ? ORDER BY a.created_at DESC, a.id DESC`,
    clientId
  );
}

export async function findClientsByPhone(phone: string | null | undefined, excludeId?: number) {
  if (!phone) return [];
  const tail = phoneTail(phone);
  if (tail.length < 7) return [];
  return all<Pick<Client, "id" | "company_name" | "contact_name" | "phone" | "business_status">>(
    `SELECT id, company_name, contact_name, phone, business_status FROM clients
     WHERE (phone ILIKE ? OR whatsapp ILIKE ?) AND id <> ? LIMIT 5`,
    `%${tail}`,
    `%${tail}`,
    excludeId ?? -1
  );
}

/* ---------------------------------------------------------------- inquiries */

const INQUIRY_SELECT = `
  SELECT i.*, au.name AS assigned_name, bu.name AS assigned_by_name, cu.name AS created_name
  FROM inquiries i
  LEFT JOIN users au ON au.id = i.assigned_to
  LEFT JOIN users bu ON bu.id = i.assigned_by
  LEFT JOIN users cu ON cu.id = i.created_by`;

export type InquiryFilters = {
  tab?: string; // open | new | mine | converted | closed | all
  q?: string;
  channel?: string;
  assigned?: string;
  page?: number;
};

export async function listInquiries(f: InquiryFilters, meId: number) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  const open = OPEN_INQUIRY_STATUSES;

  switch (f.tab ?? "open") {
    case "open":
      where.push(`i.status IN (${open.map(() => "?").join(",")})`);
      params.push(...open);
      break;
    case "new":
      where.push("i.status = 'new'");
      break;
    case "mine":
      where.push(`i.assigned_to = ? AND i.status IN (${open.map(() => "?").join(",")})`);
      params.push(meId, ...open);
      break;
    case "converted":
      where.push("i.status = 'converted'");
      break;
    case "closed":
      where.push("i.status = 'closed'");
      break;
  }
  if (f.q) {
    const like = `%${f.q.trim()}%`;
    const tail = phoneTail(f.q);
    where.push(
      `(i.name ILIKE ? OR i.company ILIKE ? OR i.message ILIKE ? OR i.interest ILIKE ? OR i.email ILIKE ?` +
        (tail.length >= 4 ? " OR i.phone ILIKE ?" : "") +
        ")"
    );
    params.push(like, like, like, like, like);
    if (tail.length >= 4) params.push(`%${tail}%`);
  }
  if (f.channel) { where.push("i.channel = ?"); params.push(f.channel); }
  if (f.assigned === "none") where.push("i.assigned_to IS NULL");
  else if (f.assigned && /^\d+$/.test(f.assigned)) { where.push("i.assigned_to = ?"); params.push(Number(f.assigned)); }

  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const total = (await get<{ n: number }>(`SELECT COUNT(*) AS n FROM inquiries i ${w}`, ...params))!.n;
  const page = Math.max(1, f.page ?? 1);
  const rows = await all<Inquiry>(
    `${INQUIRY_SELECT} ${w}
     ORDER BY CASE i.status WHEN 'new' THEN 0 WHEN 'assigned' THEN 1 ELSE 2 END,
              CASE i.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
              i.created_at DESC
     LIMIT ? OFFSET ?`,
    ...params,
    PAGE_SIZE,
    (page - 1) * PAGE_SIZE
  );
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function inquiryTabCounts(meId: number) {
  const open = OPEN_INQUIRY_STATUSES;
  const ph = open.map(() => "?").join(",");
  return (await get<Record<string, number>>(
    `SELECT
       COUNT(*) FILTER (WHERE status IN (${ph})) AS open,
       COUNT(*) FILTER (WHERE status = 'new') AS new,
       COUNT(*) FILTER (WHERE assigned_to = ? AND status IN (${ph})) AS mine,
       COUNT(*) FILTER (WHERE status = 'converted') AS converted,
       COUNT(*) FILTER (WHERE status = 'closed') AS closed,
       COUNT(*) AS all_
     FROM inquiries`,
    ...open,
    meId,
    ...open
  ))!;
}

export async function getInquiry(id: number) {
  return get<Inquiry>(`${INQUIRY_SELECT} WHERE i.id = ?`, id);
}

export async function getInquiryUpdates(id: number) {
  return all<InquiryUpdate>(
    `SELECT x.*, u.name AS user_name FROM inquiry_updates x
     LEFT JOIN users u ON u.id = x.user_id
     WHERE x.inquiry_id = ? ORDER BY x.created_at DESC, x.id DESC`,
    id
  );
}

/* ---------------------------------------------------------------- reminders */

const REMINDER_SELECT = `
  SELECT r.*, u.name AS user_name,
    COALESCE(c.company_name, c.contact_name, c.phone) AS client_label, c.phone AS client_phone,
    COALESCE(i.name, i.company, i.phone) AS inquiry_label, i.phone AS inquiry_phone
  FROM reminders r
  LEFT JOIN users u ON u.id = r.user_id
  LEFT JOIN clients c ON c.id = r.client_id
  LEFT JOIN inquiries i ON i.id = r.inquiry_id`;

export async function listReminders(opts: { userId?: number; scope: string }) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (opts.userId) { where.push("r.user_id = ?"); params.push(opts.userId); }
  const now = nowLocal();
  const today = todayLocal();
  switch (opts.scope) {
    case "overdue":
      where.push("r.done = 0 AND r.due_at < ? AND substr(r.due_at,1,10) < ?");
      params.push(now, today);
      break;
    case "today":
      where.push("r.done = 0 AND substr(r.due_at,1,10) = ?");
      params.push(today);
      break;
    case "upcoming":
      where.push("r.done = 0 AND substr(r.due_at,1,10) > ?");
      params.push(today);
      break;
    case "done":
      where.push("r.done = 1");
      break;
    default:
      where.push("r.done = 0");
  }
  const w = `WHERE ${where.join(" AND ")}`;
  const order = opts.scope === "done" ? "r.done_at DESC" : "r.due_at ASC";
  return all<Reminder>(`${REMINDER_SELECT} ${w} ORDER BY ${order} LIMIT 200`, ...params);
}

export async function reminderCounts(userId: number) {
  const today = todayLocal();
  return (await get<{ overdue: number; today: number; upcoming: number }>(
    `SELECT
       COUNT(*) FILTER (WHERE substr(due_at,1,10) < ?) AS overdue,
       COUNT(*) FILTER (WHERE substr(due_at,1,10) = ?) AS today,
       COUNT(*) FILTER (WHERE substr(due_at,1,10) > ?) AS upcoming
     FROM reminders WHERE done = 0 AND user_id = ?`,
    today, today, today, userId
  ))!;
}

export async function remindersFor(kind: "client" | "inquiry", id: number) {
  return all<Reminder>(
    `${REMINDER_SELECT} WHERE r.${kind}_id = ? ORDER BY r.done, r.due_at`,
    id
  );
}

/* ---------------------------------------------------------------- dashboard */

export async function dashboardData(meId: number) {
  const now = nowLocal();
  const today = todayLocal();
  const monthStart = `${today.slice(0, 7)}-01`;
  const open = OPEN_INQUIRY_STATUSES;
  const ph = open.map(() => "?").join(",");

  const stats = (await get<{
    clients: number;
    clients_month: number;
    open_inquiries: number;
    unassigned: number;
    won_month: number;
    my_due: number;
    my_overdue: number;
    activities_today: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM clients) AS clients,
       (SELECT COUNT(*) FROM clients WHERE created_at >= ?) AS clients_month,
       (SELECT COUNT(*) FROM inquiries WHERE status IN (${ph})) AS open_inquiries,
       (SELECT COUNT(*) FROM inquiries WHERE status = 'new' AND assigned_to IS NULL) AS unassigned,
       (SELECT COUNT(*) FROM activities WHERE status_to = 'won' AND created_at >= ?) AS won_month,
       (SELECT COUNT(*) FROM reminders WHERE user_id = ? AND done = 0 AND substr(due_at,1,10) = ?) AS my_due,
       (SELECT COUNT(*) FROM reminders WHERE user_id = ? AND done = 0 AND substr(due_at,1,10) < ?) AS my_overdue,
       (SELECT COUNT(*) FROM activities WHERE substr(created_at,1,10) = ?) AS activities_today`,
    monthStart, ...open, monthStart, meId, today, meId, today, today
  ))!;

  const start = addDays(`${today}T00:00:00`, -13);
  const [pipeline, channels, daily, myReminders, myInquiries, newInquiries, recent] = await Promise.all([
    all<{ status: string; n: number }>(
      "SELECT business_status AS status, COUNT(*) AS n FROM clients GROUP BY business_status"
    ),
    all<{ channel: string; n: number }>(
      "SELECT channel, COUNT(*) AS n FROM inquiries WHERE created_at >= ? GROUP BY channel ORDER BY n DESC",
      addDays(now, -30)
    ),
    all<{ day: string; n: number }>(
      "SELECT substr(created_at,1,10) AS day, COUNT(*) AS n FROM activities WHERE created_at >= ? GROUP BY 1",
      start
    ),
    listReminders({ userId: meId, scope: "pending" }).then((r) => r.slice(0, 8)),
    all<Inquiry>(
      `${INQUIRY_SELECT} WHERE i.assigned_to = ? AND i.status IN (${ph}) ORDER BY i.created_at DESC LIMIT 6`,
      meId, ...open
    ),
    all<Inquiry>(`${INQUIRY_SELECT} WHERE i.status = 'new' ORDER BY i.created_at DESC LIMIT 6`),
    all<Activity>(
      `SELECT a.*, u.name AS user_name, COALESCE(c.company_name, c.contact_name, c.phone) AS client_label
       FROM activities a
       LEFT JOIN users u ON u.id = a.user_id
       LEFT JOIN clients c ON c.id = a.client_id
       ORDER BY a.created_at DESC, a.id DESC LIMIT 8`
    ),
  ]);
  const byDay = new Map(daily.map((d) => [d.day, d.n]));
  const activity14 = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(start, i).slice(0, 10);
    return { day, n: byDay.get(day) ?? 0 };
  });

  return { stats, pipeline, channels, activity14, myReminders, myInquiries, newInquiries, recent, now };
}
