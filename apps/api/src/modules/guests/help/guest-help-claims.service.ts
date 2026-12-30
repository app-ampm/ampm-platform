import { Injectable } from "@nestjs/common";
import { errors, RSVP_ERRORS, type GuestAnswerBy, type GuestHelpKind } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { isWeddingOver } from "../rsvp/rsvp-link-state.js";
import { comparable } from "../rsvp/rsvp-names.js";
import { GuestHelpNotices } from "./guest-help-notices.js";

/** Somebody the RSVP team has to look at: who they say they are, and the link they came from. */
export interface NewClaim {
  readonly projectId: string;
  readonly linkId: string;
  readonly kind: Extract<GuestHelpKind, "match" | "new_link">;
  readonly name: string;
  readonly phone: string;
}

/** What a household that is known wants of the team. */
export interface NewAsk {
  readonly projectId: string;
  readonly linkId: string;
  readonly householdId: string;
  readonly message: string;
  readonly answerBy: GuestAnswerBy;
}

/** A correction once the household's reply is sent, and a question before. */
type AskKind = Extract<GuestHelpKind, "correction" | "question">;

type Tx = Prisma.TransactionClient;

/**
 * Keeps what a guest says of themself when the list does not know them, or their link has stopped (AC-10.5,
 * AC-10.12, D-364). Nobody is put on the list by it. Somebody who asks again is the same one, counted again.
 */
@Injectable()
export class GuestHelpClaims {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weddings: WeddingRecords,
    private readonly audit: GuestAudit,
    private readonly notices: GuestHelpNotices,
  ) {}

  /**
   * Somebody the list does not know, or whose link has stopped. The wedding is held first, as whoever closes it holds it:
   * nobody's name and number come in after that (409).
   */
  async keep({ projectId, linkId, kind, name, phone }: NewClaim): Promise<void> {
    const isNew = await this.prisma.$transaction(async (tx) => {
      const wedding = await this.weddings.lock(projectId, tx);
      if (isWeddingOver(wedding)) throw errors.conflict(RSVP_ERRORS.otherKind);
      await this.holdLink(linkId, tx);
      const kept = { ...waiting(projectId, linkId), requestType: kind, claimedPhone: phone };
      const select = { id: true, claimedName: true };
      const others = await tx.guestSupportRequest.findMany({ where: kept, select });
      const isSame = (claimed: string | null) =>
        claimed !== null && comparable(claimed) === comparable(name);
      const same = others.find(({ claimedName }) => isSame(claimedName));
      const data = { requestType: kind, claimedName: name, claimedPhone: phone };
      return this.put({ projectId, linkId, sameId: same?.id, data }, tx);
    });
    if (isNew) await this.notices.asked(projectId);
  }

  /**
   * What a household wrote; the same words sent twice are one message. `kindNow` holds the wedding, refuses when
   * nothing stands any more, and says which kind it is: before the link is held, as whoever stops one holds them.
   */
  async ask(
    { projectId, linkId, householdId, message, answerBy }: NewAsk,
    kindNow: (tx: Tx) => Promise<AskKind>,
  ): Promise<void> {
    const isNew = await this.prisma.$transaction(async (tx) => {
      const kind = await kindNow(tx);
      await this.holdLink(linkId, tx);
      const words = { requestType: kind, familyGroupId: householdId, message };
      const where = { ...waiting(projectId, linkId), ...words };
      const same = await tx.guestSupportRequest.findFirst({ where, select: { id: true } });
      return this.put({ projectId, linkId, sameId: same?.id, data: { ...words, answerBy } }, tx);
    });
    if (isNew) await this.notices.asked(projectId);
  }

  /** One at a time for each link, so a page sent twice is one call for help. */
  private async holdLink(linkId: string, tx: Tx): Promise<void> {
    await tx.$queryRaw`SELECT id FROM rsvp_tokens WHERE id = ${linkId}::uuid FOR NO KEY UPDATE`;
  }

  /** Counts one that waits already again, or adds it; answers whether it is new, which the team is told. */
  private async put({ projectId, linkId, sameId, data }: Put, tx: Tx): Promise<boolean> {
    if (sameId !== undefined) {
      const again = { timesAsked: { increment: 1 } };
      await tx.guestSupportRequest.update({ where: { id: sameId }, data: again });
      return false;
    }
    const { id: entityId } = await tx.guestSupportRequest.create({
      data: { ...data, projectId, rsvpTokenId: linkId },
      select: { id: true },
    });
    const of = { entityType: "guest_support_request", entityId, projectId } as const;
    await this.audit.record({ action: "create", ...of, after: { linkId } }, tx);
    return true;
  }
}

type NewRow = Omit<Prisma.GuestSupportRequestUncheckedCreateInput, "projectId" | "rsvpTokenId">;

interface Put extends Pick<NewClaim, "projectId" | "linkId"> {
  /** The one that waits already; undefined when there is none. */
  readonly sameId: string | undefined;
  readonly data: NewRow;
}

const waiting = (projectId: string, rsvpTokenId: string) =>
  ({ projectId, rsvpTokenId, status: "open", deletedAt: null }) as const;
