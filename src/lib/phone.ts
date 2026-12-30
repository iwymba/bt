/** Country code used to turn local numbers (071…) into WhatsApp links (9471…). */
const COUNTRY = (process.env.NEXT_PUBLIC_DEFAULT_COUNTRY_CODE ?? "94").replace(/\D/g, "");

export function waNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return COUNTRY + digits.slice(1);
  if (digits.length <= 9) return COUNTRY + digits;
  return digits;
}

export const waLink = (phone: string, text?: string) =>
  `https://wa.me/${waNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
