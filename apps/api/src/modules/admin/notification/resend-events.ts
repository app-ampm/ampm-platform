import { z } from "zod";

/**
 * The part of a Resend email webhook AMPM reads (D-213): its type, the email's ids, the recipients and,
 * for a bounce, its type (`Permanent`, `Transient` or `Undetermined`). Anything else Resend sends is
 * ignored, and the subject, sender and tags are never stored.
 */
export const resendEvent = z.object({
  type: z.string().min(1).max(128),
  created_at: z.string().max(64).optional(),
  data: z.object({
    email_id: z.string().max(255).optional(),
    message_id: z.string().max(255).optional(),
    to: z.array(z.string().max(320)).max(50).default([]),
    bounce: z
      .object({ type: z.string().max(64).optional(), subType: z.string().max(64).optional() })
      .optional(),
  }),
});
export type ResendEvent = z.infer<typeof resendEvent>;

/** What an event means for AMPM's records. */
export type DeliveryOutcome =
  | { readonly kind: "delivered" }
  | { readonly kind: "bounced"; readonly permanent: boolean }
  | { readonly kind: "complained" }
  | { readonly kind: "failed" }
  | { readonly kind: "ignored" };

/**
 * An event's outcome: delivered; a bounce, permanent only when Resend says `Permanent`; a spam
 * complaint; a send Resend gave up on; or nothing AMPM acts on (sent, opened, delayed and the rest).
 *
 * @example
 * outcomeOf(event); // { kind: "bounced", permanent: true }
 */
export function outcomeOf(event: ResendEvent): DeliveryOutcome {
  switch (event.type) {
    case "email.delivered":
      return { kind: "delivered" };
    case "email.bounced":
      return { kind: "bounced", permanent: event.data.bounce?.type === "Permanent" };
    case "email.complained":
      return { kind: "complained" };
    case "email.failed":
      return { kind: "failed" };
    default:
      return { kind: "ignored" };
  }
}

/** An address as the suppression list keeps it: trimmed and lowercased. */
export function normaliseAddress(address: string): string {
  return address.trim().toLowerCase();
}

/**
 * What `webhook_events` keeps of the event: the type, the time, the ids, the recipients (the job that
 * applies it needs them) and the bounce's type; never the subject or anything else Resend sent.
 */
export function storedPayload(event: ResendEvent) {
  const { email_id, message_id, to, bounce } = event.data;
  // Absent fields are left out rather than null, so the job's parse of the stored copy reads them back.
  return {
    type: event.type,
    ...(event.created_at ? { created_at: event.created_at } : {}),
    data: {
      to,
      ...(email_id ? { email_id } : {}),
      ...(message_id ? { message_id } : {}),
      ...(bounce ? { bounce } : {}),
    },
  };
}
