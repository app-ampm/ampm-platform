/*
 * The addresses that open the phone's own dialler, WhatsApp or mail app for a number or an email the
 * team has on file. Pure: the caller opens them.
 */

const digitsOf = (phone: string): string => phone.replace(/\D/g, "");

/** `tel:+919810024680`, or null when the number has no digits. */
export function telUrl(phone: string | null): string | null {
  const digits = phone ? digitsOf(phone) : "";
  if (!phone || digits === "") return null;
  return `tel:${phone.trim().startsWith("+") ? "+" : ""}${digits}`;
}

/**
 * WhatsApp's own address for a chat with a number in international form: `https://wa.me/919810024680`. `text` is
 * written in the chat, ready to send.
 */
export function whatsappUrl(phone: string | null, text?: string): string | null {
  const digits = phone?.trim().startsWith("+") ? digitsOf(phone) : "";
  if (digits === "") return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** `mailto:rohit@example.com`, or null without an email. */
export function mailUrl(email: string | null): string | null {
  return email ? `mailto:${email}` : null;
}
