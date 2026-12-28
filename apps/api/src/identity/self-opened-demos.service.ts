import { Injectable } from "@nestjs/common";

import { PrismaService } from "../db/prisma.service.js";
import type { Prisma } from "../generated/prisma/client.js";
import { AuditService } from "../policy/audit.service.js";

/** Why the sessions of a demo end when one of its two addresses is proved alone. */
export const DEMO_SETTLED = "demo_address_proved";

/** The one address a right code was sent to, and so proves. */
export type ProvedAddress =
  | { readonly phone: string; readonly email?: undefined }
  | { readonly phone?: undefined; readonly email: string };

/**
 * The demos their prospects opened themselves (D-442). One code goes to both addresses somebody gives on the website, so a
 * right one proves one of the two and never says which: the other may be a slip of the finger, or a stranger's on purpose.
 * Such a demo is signed in to with either, but
 * - a code asked for with one of them goes to that one alone (`ClientLoginsRepository`), and
 * - the first that is proved alone keeps the demo: `keepOnly` takes the other off, and the caller ends the sessions.
 * A demo that Sales opened, or opened again, holds the addresses Sales gave it and is none of these.
 *
 * @example
 * if (await selfOpened.keepOnly(userId, { phone }, tx)) await sessions.revokeAllForUser(userId, DEMO_SETTLED);
 */
@Injectable()
export class SelfOpenedDemos {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** The addresses such a demo is signed in to with; null for every other login. */
  async addressesOf(
    userId: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<{ phone: string | null; email: string | null } | null> {
    const user = await db.user.findFirst({
      where: {
        ...{ id: userId, userType: "demo", createdBy: userId, deletedAt: null },
        OR: [{ updatedBy: null }, { updatedBy: userId }],
      },
      select: {
        phone: true,
        accountContacts: {
          where: { relation: "self", deletedAt: null },
          select: { email: true },
          take: 1,
        },
      },
    });
    return user ? { phone: user.phone, email: user.accountContacts[0]?.email ?? null } : null;
  }

  /** Takes the unproved address off; false when there is none, or the demo isn't one of these. */
  async keepOnly(
    userId: string,
    { phone, email }: ProvedAddress,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const has = await this.addressesOf(userId, tx);
    if (!has?.phone || !has.email) return false;
    if (has.phone !== phone && has.email !== email) return false;
    const unproved = phone ? "email" : "phone";
    if (unproved === "phone") {
      await tx.user.update({ where: { id: userId }, data: { phone: null } });
    }
    await tx.accountContact.updateMany({
      where: { userId, relation: "self", deletedAt: null },
      data: { [unproved]: null },
    });
    await this.audit.record(
      {
        action: "update",
        entityType: "user",
        entityId: userId,
        after: { signsInWith: phone ? "phone" : "email", removed: unproved },
      },
      tx,
    );
    return true;
  }
}
