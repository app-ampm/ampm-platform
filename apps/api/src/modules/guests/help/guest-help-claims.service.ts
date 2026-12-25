import { Injectable } from "@nestjs/common";
import type { GuestHelpKind } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { comparable } from "../rsvp/rsvp-names.js";
import { GuestHelpNotices } from "./guest-help-notices.js";

/** Somebody the RSVP team has to look at: who they say they are, and the link they came from. */
export interface NewClaim {
  readonly projectId: string;
  readonly linkId: string;
  readonly kind: GuestHelpKind;
  readonly name: string;
  readonly phone: string;
}

/**
 * Keeps what a guest says of themself when the list does not know them, or their link has stopped (AC-10.5,
 * AC-10.12, D-364). Nobody is put on the list by it. Somebody who asks again is the same one, counted again.
 */
@Injectable()
export class GuestHelpClaims {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: GuestAudit,
    private readonly notices: GuestHelpNotices,
  ) {}

  async keep({ projectId, linkId, kind, name, phone }: NewClaim): Promise<void> {
    const isNew = await this.prisma.$transaction(async (tx) => {
      // One at a time for each link, so a page sent twice is one call for help.
      await tx.$queryRaw`SELECT id FROM rsvp_tokens WHERE id = ${linkId}::uuid FOR NO KEY UPDATE`;
      const waiting = await tx.guestSupportRequest.findMany({
        where: {
          projectId,
          rsvpTokenId: linkId,
          requestType: kind,
          claimedPhone: phone,
          status: "open",
          deletedAt: null,
        },
        select: { id: true, claimedName: true },
      });
      const same = waiting.find(({ claimedName }) => comparable(claimedName) === comparable(name));
      if (same) {
        const data = { timesAsked: { increment: 1 } };
        await tx.guestSupportRequest.update({ where: { id: same.id }, data });
        return false;
      }
      const { id: entityId } = await tx.guestSupportRequest.create({
        data: {
          projectId,
          rsvpTokenId: linkId,
          requestType: kind,
          claimedName: name,
          claimedPhone: phone,
        },
        select: { id: true },
      });
      const of = { entityType: "guest_support_request", entityId, projectId } as const;
      await this.audit.record({ action: "create", ...of, after: { linkId } }, tx);
      return true;
    });
    if (isNew) await this.notices.asked(projectId);
  }
}
