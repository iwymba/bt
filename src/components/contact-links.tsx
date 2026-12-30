import { Mail, MessageCircle, Phone } from "lucide-react";
import { telLink, waLink } from "@/lib/phone";
import { cn } from "./ui";

/** One-tap Call / WhatsApp / Email buttons. */
export function ContactLinks({
  phone,
  whatsapp,
  email,
  size = "md",
  waText,
}: {
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  size?: "sm" | "md";
  waText?: string;
}) {
  const wa = whatsapp ?? phone;
  const cls = cn(
    "inline-grid place-items-center rounded-lg border border-line-strong bg-surface text-ink-2 transition hover:text-ink",
    size === "sm" ? "size-9 md:size-7" : "size-11 sm:size-9"
  );
  const icon = size === "sm" ? "size-4 md:size-3.5" : "size-[18px] sm:size-4";
  return (
    <div className="flex items-center gap-2 md:gap-1.5">
      {phone && (
        <a href={telLink(phone)} className={cn(cls, "hover:border-blue-300 hover:bg-blue-50")} title={`Call ${phone}`} aria-label={`Call ${phone}`}>
          <Phone className={icon} />
        </a>
      )}
      {wa && (
        <a href={waLink(wa, waText)} target="_blank" rel="noreferrer" className={cn(cls, "hover:border-emerald-300 hover:bg-emerald-50")} title={`WhatsApp ${wa}`} aria-label={`WhatsApp ${wa}`}>
          <MessageCircle className={icon} />
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`} className={cn(cls, "hover:border-violet-300 hover:bg-violet-50")} title={`Email ${email}`} aria-label={`Email ${email}`}>
          <Mail className={icon} />
        </a>
      )}
    </div>
  );
}
