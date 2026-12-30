/**
 * Option lists used across the app. `tone` maps to badge colours in <Badge/>.
 * Every badge shows a text label, so colour is never the only signal.
 */
export type Tone = "gray" | "blue" | "green" | "amber" | "red" | "violet" | "teal" | "orange";
export type Option = { value: string; label: string; tone?: Tone };

export const CONTACT_METHODS: Option[] = [
  { value: "phone", label: "Phone call", tone: "blue" },
  { value: "whatsapp", label: "WhatsApp", tone: "green" },
  { value: "email", label: "Email", tone: "violet" },
  { value: "in_person", label: "In person", tone: "orange" },
  { value: "sms", label: "SMS", tone: "teal" },
];

export const CALL_OUTCOMES: Option[] = [
  { value: "answered", label: "Answered / talked", tone: "green" },
  { value: "no_answer", label: "No answer", tone: "red" },
  { value: "busy", label: "Busy / line cut", tone: "amber" },
  { value: "call_back", label: "Asked to call back", tone: "amber" },
  { value: "message_sent", label: "Message sent", tone: "blue" },
  { value: "replied", label: "Client replied", tone: "green" },
  { value: "wrong_number", label: "Wrong number", tone: "gray" },
  { value: "meeting_done", label: "Met in person", tone: "violet" },
];

/** Outcomes that mean "try again" – a follow-up reminder is created automatically. */
export const RETRY_OUTCOMES = new Set(["no_answer", "busy", "call_back"]);

export const BUSINESS_STATUSES: Option[] = [
  { value: "new", label: "New lead", tone: "gray" },
  { value: "contacted", label: "Contacted", tone: "blue" },
  { value: "follow_up", label: "Need follow-up", tone: "amber" },
  { value: "interested", label: "Interested", tone: "teal" },
  { value: "meeting", label: "Meeting scheduled", tone: "violet" },
  { value: "proposal", label: "Proposal sent", tone: "orange" },
  { value: "negotiation", label: "Negotiation", tone: "orange" },
  { value: "won", label: "Won / client", tone: "green" },
  { value: "lost", label: "Lost", tone: "red" },
  { value: "not_interested", label: "Not interested", tone: "gray" },
];

export const PRIORITIES: Option[] = [
  { value: "low", label: "Low", tone: "gray" },
  { value: "medium", label: "Medium", tone: "blue" },
  { value: "high", label: "High", tone: "red" },
];

export const CLIENT_SOURCES: Option[] = [
  { value: "cold_call", label: "Cold call" },
  { value: "inquiry", label: "Inbound inquiry" },
  { value: "referral", label: "Referral" },
  { value: "social", label: "Social media" },
  { value: "website", label: "Website" },
  { value: "walk_in", label: "Walk-in" },
  { value: "other", label: "Other" },
];

export const INQUIRY_CHANNELS: Option[] = [
  { value: "whatsapp", label: "WhatsApp", tone: "green" },
  { value: "phone", label: "Phone call", tone: "blue" },
  { value: "email", label: "Email", tone: "violet" },
  { value: "website", label: "Website form", tone: "teal" },
  { value: "facebook", label: "Facebook / Instagram", tone: "blue" },
  { value: "walk_in", label: "Walk-in", tone: "orange" },
  { value: "other", label: "Other", tone: "gray" },
];

export const INQUIRY_STATUSES: Option[] = [
  { value: "new", label: "New", tone: "red" },
  { value: "assigned", label: "Assigned", tone: "amber" },
  { value: "contacted", label: "Contacted", tone: "blue" },
  { value: "qualified", label: "Qualified", tone: "teal" },
  { value: "converted", label: "Converted to client", tone: "green" },
  { value: "closed", label: "Closed", tone: "gray" },
];

export const OPEN_INQUIRY_STATUSES = ["new", "assigned", "contacted", "qualified"];

export const SERVICES = [
  "Website development",
  "E-commerce store",
  "Mobile app",
  "Website update / add feature",
  "SEO / Digital marketing",
  "Social media management",
  "Hosting / Domain",
  "Branding / Design",
  "Custom software",
  "Other",
];

export const ROLES: Option[] = [
  { value: "admin", label: "Admin", tone: "violet" },
  { value: "manager", label: "Manager", tone: "blue" },
  { value: "employee", label: "Employee", tone: "gray" },
];

export function optionFor(list: Option[], value: string | null | undefined): Option | undefined {
  return list.find((o) => o.value === value);
}

export function labelFor(list: Option[], value: string | null | undefined): string {
  return optionFor(list, value)?.label ?? (value ? value.replace(/_/g, " ") : "—");
}

export const values = (list: Option[]) => list.map((o) => o.value) as [string, ...string[]];
