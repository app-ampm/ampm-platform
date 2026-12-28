import type { CodeChannel } from "@ampm/core";

const TO_THE_MOBILE = { whatsapp: "on WhatsApp", sms: "by text message" } as const;

/** Where nothing goes to a mobile, somebody who typed one may have given AMPM no email with it. */
const BY_EMAIL = "Enter the code we sent to the email AMPM has for you.";
const TRY_EMAIL = "If it doesn’t come, press Change and use your email.";

/**
 * The line that asks for the code and says where to look for it (D-442). The API says how codes travel now, never what is
 * on file for this one person, so neither does this. `typed` is what they signed in with, where that can change.
 *
 * @example
 * codeWords(["whatsapp", "email"]); // "Enter the code we sent on WhatsApp and by email, to the details AMPM has for you."
 */
export function codeWords(by: readonly CodeChannel[], typed?: "phone" | "email"): string {
  const mobile = by.includes("whatsapp") ? "whatsapp" : by.includes("sms") ? "sms" : undefined;
  if (!mobile) {
    if (!by.includes("email")) return "Enter the code below.";
    return typed === "phone" ? `${BY_EMAIL} ${TRY_EMAIL}` : BY_EMAIL;
  }
  const way = TO_THE_MOBILE[mobile];
  return by.includes("email")
    ? `Enter the code we sent ${way} and by email, to the details AMPM has for you.`
    : `Enter the code we sent ${way}, to the number AMPM has for you.`;
}
