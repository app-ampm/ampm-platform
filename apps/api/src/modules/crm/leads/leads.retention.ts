import { Injectable } from "@nestjs/common";
import { addDays, indiaDay, monthsAfter } from "@ampm/core";

import { ERASED } from "../../../common/guest-record.js";
import {
  type Agreed,
  type DueToGo,
  KeptForATime,
  proposedThrough,
  type RetentionClock,
} from "../../../common/kept-for-a-time.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { storedDay } from "../../../db/stored-times.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { DemoUserService } from "../../../identity/demo-user.service.js";
import { SessionService } from "../../../policy/session.service.js";
import { SentMessages } from "../../admin/notification/sent-messages.service.js";
import { DemoAccountsRepository } from "../accounts/demo-accounts.repository.js";

/** The shortest month, so that no enquiry whose time is up is left out of the first look. */
const SHORTEST_MONTH = 28;

/**
 * How long an enquiry that came to nothing is kept (AC-27.3, D-395): so many months after it was closed. Who it was from,
 * what they asked for, why it ended and what AMPM wrote of each call go, with their demo login; where it came from and its
 * dates stay, so that no report changes. One that became a client is no longer an enquiry, and is not reached.
 */
@Injectable()
export class LeadsRetention extends KeptForATime {
  readonly kind = "leads";

  constructor(
    private readonly prisma: PrismaService,
    private readonly demos: DemoAccountsRepository,
    private readonly logins: DemoUserService,
    private readonly sessions: SessionService,
    private readonly sent: SentMessages,
  ) {
    super();
  }

  async due(clock: RetentionClock, leadId?: string): Promise<DueToGo[]> {
    const { leadMonths } = clock.periods;
    const through = proposedThrough(clock);
    const before = storedDay(addDays(through, 1 - leadMonths * SHORTEST_MONTH));
    const rows = await this.prisma.lead.findMany({
      where: {
        ...(leadId === undefined ? {} : { id: leadId }),
        ...{ status: "closed", erasedAt: null },
        // One that the version before this closed, while the two ran side by side, has no day of its own.
        OR: [{ closedAt: { lt: before } }, { closedAt: null, updatedAt: { lt: before } }],
      },
      orderBy: [{ closedAt: "asc" }, { id: "asc" }],
      select: { id: true, closedAt: true, updatedAt: true },
    });
    return rows.flatMap(({ id: subjectId, closedAt, updatedAt }) => {
      const goesOn = monthsAfter(indiaDay(closedAt ?? updatedAt), leadMonths);
      return goesOn <= through ? [{ subjectId, goesOn, count: 1 }] : [];
    });
  }

  async erase(leadId: string, clock: RetentionClock, agreed: Agreed): Promise<number> {
    const [due] = await this.due(clock, leadId);
    if (!due) return 0;
    const login = await this.prisma.$transaction(async (tx) => {
      const { by } = agreed;
      await this.eraseLead(leadId, agreed, tx);
      await this.sent.forget({ entityType: "lead", entityId: leadId }, tx);
      const demo = await this.demos.findForLead(leadId, tx);
      if (!demo) return null;
      await this.demos.erase(demo.id, by, tx);
      await this.logins.erase(demo.demoUserId, by, tx);
      return demo.demoUserId;
    });
    if (login) await this.sessions.revokeAllForUser(login, "erased");
    return 1;
  }

  private async eraseLead(
    leadId: string,
    { by, at }: Agreed,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.lead.update({
      where: { id: leadId },
      data: {
        name: ERASED,
        email: null,
        phone: null,
        contactPreference: null,
        destinationText: null,
        requirements: null,
        contactConfirmedAt: null,
        contactConfirmedBy: null,
        closedReason: null,
        erasedAt: at,
        updatedBy: by,
      },
    });
    await tx.demoRequest.updateMany({
      where: { leadId, confirmedAt: null, endedAt: null },
      data: { phone: null, email: null, endedAt: at },
    });
    await tx.leadActivity.updateMany({
      where: { leadId },
      data: { summary: null, questionnaireJson: Prisma.DbNull, updatedBy: by },
    });
  }
}
