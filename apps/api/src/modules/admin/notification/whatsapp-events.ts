import { createHash } from "node:crypto";

import { isoDateTime } from "@ampm/core";
import { z } from "zod";

/*
 * What Meta reports of the WhatsApp messages AMPM sent (D-439). Contract:
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/status
 */

/**
 * What AMPM keeps of Meta's id for a message, on its row, on the stored report and in the logs: a digest. The id itself
 * spells out the number it was sent to, so it stays nowhere.
 *
 * @example
 * whatsappRef("wamid.HBgL…"); // "whatsapp:9f86d081…"
 */
export const whatsappRef = (messageId: string): string =>
  `whatsapp:${createHash("sha256").update(messageId).digest("hex")}`;

/** The furthest time Meta may name, in seconds: past it no date can be made of it. */
const MAX_SECONDS = 10_000_000_000;
const nowInSeconds = () => Math.floor(Date.now() / 1000);

/** One message's status. Only what it is about must be readable: a failure is not lost for an odd time or error. */
const metaStatus = z.object({
  id: z.string().min(1).max(1024),
  status: z.string(),
  timestamp: z.coerce.number().int().positive().max(MAX_SECONDS).catch(nowInSeconds),
  errors: z.array(z.object({ code: z.number().int() })).catch([]),
});

/**
 * One request of Meta's: up to 1,000 updates, of any kind the address is subscribed to. What people write to AMPM's number
 * comes the same way; nothing of it is read, and nobody's number either.
 */
const metaNotice = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          value: z.object({ statuses: z.array(z.unknown()).default([]) }).catch({ statuses: [] }),
        }),
      ),
    }),
  ),
});

/** What `webhook_events` keeps of one report, and its job reads back: never a number, a name or Meta's own words. */
export const whatsappReport = z.object({
  ref: z.string().min(1).max(255),
  /** `read` stands for delivered: Meta leaves `delivered` out when the message was read at once. */
  status: z.enum(["delivered", "read", "failed"]),
  at: isoDateTime,
  /** Meta's code for why it failed. */
  code: z.number().int().nullable(),
});
export type WhatsappReport = z.infer<typeof whatsappReport>;

/**
 * The reports in a request that change something, or null when it is no request of Meta's. That a message was sent is not
 * among them: AMPM knows it from the sending.
 *
 * @example
 * whatsappReportsOf(json); // [{ ref: "whatsapp:9f86…", status: "failed", at: "2026-12-27T10:00:00.000Z", code: 131026 }]
 */
export function whatsappReportsOf(json: unknown): readonly WhatsappReport[] | null {
  const notice = metaNotice.safeParse(json);
  if (!notice.success) return null;
  const statuses = notice.data.entry.flatMap(({ changes }) =>
    changes.flatMap(({ value }) => value.statuses),
  );
  return statuses.flatMap((each) => {
    const read = metaStatus.safeParse(each);
    if (!read.success) return [];
    const { id, status, timestamp, errors } = read.data;
    const report = whatsappReport.safeParse({
      ref: whatsappRef(id),
      status,
      at: new Date(timestamp * 1000).toISOString(),
      code: errors[0]?.code ?? null,
    });
    return report.success ? [report.data] : [];
  });
}
