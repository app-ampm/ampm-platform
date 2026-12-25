import { Injectable } from "@nestjs/common";
import { rsvpSessionError, type Acknowledged, type RsvpFound } from "@ampm/core";

import { requestContext } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { GuestAudit } from "../guest-audit.service.js";
import { OPENED_LINK, rsvpLinkState, type OpenedLink } from "./rsvp-link-state.js";
import {
  guestSessionRefusal,
  guestSessionTokenFrom,
  hashGuestSession,
  mintGuestSession,
  needsSeen,
} from "./rsvp-session-rules.js";
import { RsvpRepository } from "./rsvp.repository.js";

const SESSION = {
  id: true,
  projectId: true,
  familyGroupId: true,
  startedAt: true,
  lastSeenAt: true,
  confirmedAt: true,
  endedAt: true,
  link: { select: OPENED_LINK },
  household: { select: { deletedAt: true } },
} as const satisfies Prisma.GuestSessionSelect;

/** A guest at work: their one household, which no request can name another in place of. */
export interface GuestAtWork {
  readonly sessionId: string;
  readonly projectId: string;
  readonly householdId: string;
  readonly link: OpenedLink;
}

/**
 * A guest's sessions (AC-17.7, D-364). Each belongs to one household from the start, and every request made with it
 * asks again whether the link, the wedding and the household still stand, so a link the team stops ends the pages
 * that are open too.
 */
@Injectable()
export class RsvpSessions {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rsvp: RsvpRepository,
    private readonly audit: GuestAudit,
  ) {}

  /** Opens a session for a household, which reads nothing until somebody says that the household is theirs. */
  async open({ id, projectId }: OpenedLink, familyGroupId: string): Promise<RsvpFound> {
    const household = await this.rsvp.size(familyGroupId);
    if (household === null) throw rsvpSessionError("household_gone");
    const { token: sessionToken, hash: sessionTokenHash } = mintGuestSession();
    const now = new Date();
    const times = { startedAt: now, lastSeenAt: now };
    await this.prisma.guestSession.create({
      data: { projectId, rsvpTokenId: id, familyGroupId, sessionTokenHash, ...times },
      select: { id: true },
    });
    return { result: "found", sessionToken, household };
  }

  /** Who an `Authorization` header stands for; the 401 with its reason when it stands for nobody. */
  async authenticate(
    header: string | undefined,
    needs: { readonly needsYes: boolean },
  ): Promise<GuestAtWork> {
    const token = guestSessionTokenFrom(header);
    if (token === null) throw rsvpSessionError("no_session");
    return this.admit({ sessionTokenHash: hashGuestSession(token) }, needs);
  }

  /**
   * The guest of a session AMPM names itself, in the address of a file it signed (`RsvpFiles`): refused as their own
   * requests are once the session, the link or the household is gone.
   */
  resume(id: string): Promise<GuestAtWork> {
    return this.admit({ id }, { needsYes: true });
  }

  private async admit(
    which: { readonly id: string } | { readonly sessionTokenHash: string },
    needs: { readonly needsYes: boolean },
  ): Promise<GuestAtWork> {
    const now = new Date();
    const row = await this.prisma.guestSession.findUnique({
      where: { ...which, deletedAt: null },
      select: SESSION,
    });
    if (row === null) throw rsvpSessionError("no_session");
    const { id: sessionId, link, projectId, familyGroupId: householdId } = row;
    const isLinkOpen = rsvpLinkState(link, now) === "open";
    const isHouseholdThere = row.household.deletedAt === null;
    const reason = guestSessionRefusal({ ...row, isLinkOpen, isHouseholdThere }, now, needs);
    if (reason !== null) throw rsvpSessionError(reason);
    if (needsSeen(row.lastSeenAt, now)) await this.seen(sessionId, now);
    requestContext.setGuestActor({ linkId: link.id, sessionId });
    return { sessionId, projectId, householdId, link };
  }

  /** "Yes, this is us": from here on the session reads its household. It is what the history keeps of a link's use. */
  async confirm({ sessionId, projectId, householdId }: GuestAtWork): Promise<Acknowledged> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.guestSession.updateMany({
        where: { id: sessionId, confirmedAt: null, endedAt: null },
        data: { confirmedAt: new Date() },
      });
      if (count === 0) return;
      const of = { entityType: "guest_session", entityId: sessionId, projectId } as const;
      await this.audit.record({ action: "create", ...of, after: { householdId } }, tx);
    });
    return { ok: true };
  }

  /** Ends a session, so that its token opens nothing any more; answers whether this is what ended it. */
  async end({ sessionId }: GuestAtWork): Promise<boolean> {
    const { count } = await this.prisma.guestSession.updateMany({
      where: { id: sessionId, endedAt: null },
      data: { endedAt: new Date() },
    });
    return count > 0;
  }

  private async seen(id: string, lastSeenAt: Date): Promise<void> {
    await this.prisma.guestSession.update({
      where: { id },
      data: { lastSeenAt },
      select: { id: true },
    });
  }
}
