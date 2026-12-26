import { Injectable } from "@nestjs/common";

import { Prisma } from "../../../generated/prisma/client.js";
import { providerRefsFor } from "./email-delivery.repository.js";

/**
 * Makes the sending forget somebody whose details are erased (D-394, D-395): what their messages said and where they went
 * in `notifications`, and the address in the mail provider's reports on them in `webhook_events`. That something was sent,
 * and when, stays.
 */
@Injectable()
export class SentMessages {
  /**
   * @example
   * await sent.forget({ entityType: "lead", entityId: leadId }, tx);
   */
  async forget(where: Prisma.NotificationWhereInput, tx: Prisma.TransactionClient): Promise<void> {
    const rows = await tx.notification.updateManyAndReturn({
      where,
      data: { data: Prisma.DbNull, recipientAddress: null },
      select: { providerRef: true },
    });
    const refs = rows.flatMap(({ providerRef }) =>
      providerRef ? providerRefsFor(providerRef) : [],
    );
    if (refs.length === 0) return;
    await tx.$executeRaw`
      UPDATE webhook_events SET payload = jsonb_set(payload, '{data,to}', '[]'::jsonb)
      WHERE provider = 'resend' AND payload -> 'data' ->> 'message_id' = ANY(${refs}::text[])`;
  }
}
