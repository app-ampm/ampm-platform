import { Injectable } from "@nestjs/common";
import { rsvpSessionError } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { RsvpReplyRepository, type SentReply } from "./rsvp-reply.repository.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";

/**
 * Whether what a guest writes still has something to stand on. The guard asks when a request comes in; this asks again
 * once nothing can change any more, so a link stopped, a household taken off or a wedding closed in between writes
 * nothing. Every write of a guest's page starts here, and holds the wedding before anything else, as the team's do.
 */
@Injectable()
export class RsvpStanding {
  constructor(
    private readonly records: WeddingRecords,
    private readonly replies: RsvpReplyRepository,
  ) {}

  /** Holds the wedding still until the transaction ends; answers the reply the household has sent, if any. */
  async hold(guest: GuestAtWork, tx: Prisma.TransactionClient): Promise<SentReply | null> {
    const { status } = await this.records.lock(guest.projectId, tx);
    const stands = status !== "closed" && (await this.replies.stands(guest, tx));
    if (!stands) throw rsvpSessionError("link_closed");
    return this.replies.sent(guest, tx);
  }
}
