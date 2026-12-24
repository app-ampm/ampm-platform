import { Injectable } from "@nestjs/common";
import {
  addDays,
  errors,
  indiaDate,
  indiaDay,
  type CalendarLink,
  type NewCalendarLink,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { CalendarTokens } from "../../identity/calendar-tokens.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { listReach } from "../../policy/list-reach.js";
import { PrincipalService } from "../../policy/principal.service.js";
import type { StaffPrincipal } from "../../policy/principal.types.js";
import { calendarFeed } from "./calendar-feed.js";
import { TeamCalendarReads } from "./team-calendar.service.js";

/** How much of the calendar a phone keeps: last month, and a year and a month ahead. */
const DAYS_BACK = 31;
const DAYS_AHEAD = 400;

const ENTITY = "auth_token";

/**
 * The private link that shows a person their calendar on their own phone (TW-02, D-341). The link is the whole of
 * its proof, so each time it is asked for, the person behind it is looked up again: once they have left AMPM, or no
 * longer read weddings, it is a page that isn't there.
 */
@Injectable()
export class CalendarLinks {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: CalendarTokens,
    private readonly principals: PrincipalService,
    private readonly calendar: TeamCalendarReads,
    private readonly audit: AuditService,
  ) {}

  async of(userId: string): Promise<CalendarLink> {
    const link = await this.tokens.live(userId);
    return { madeAt: link?.createdAt.toISOString() ?? null };
  }

  /** A new link; the one they had stops working. */
  make(userId: string): Promise<NewCalendarLink> {
    return this.prisma.$transaction(async (tx) => {
      const { id, secret, madeAt } = await this.tokens.issue(userId, tx);
      const after = { purpose: "calendar_feed", userId };
      await this.audit.record({ action: "create", entityType: ENTITY, entityId: id, after }, tx);
      return { madeAt: madeAt.toISOString(), path: `/calendar-feeds/${secret}.ics` };
    });
  }

  /** Ends the link; with none to end, there is nothing to say. */
  end(userId: string): Promise<CalendarLink> {
    return this.prisma.$transaction(async (tx) => {
      const link = await this.tokens.live(userId, tx);
      if (link) {
        await this.tokens.end(userId, tx);
        const before = { purpose: "calendar_feed", userId };
        const event = { action: "delete", entityType: ENTITY, entityId: link.id, before } as const;
        await this.audit.record(event, tx);
      }
      return { madeAt: null };
    });
  }

  /** What a phone gets for a link: the calendar of the person who made it, as it is now. */
  async feed(secret: string, now = new Date()): Promise<Buffer> {
    const reader = await this.readerOf(secret, now);
    if (!reader) throw errors.notFound();
    const today = indiaDay(now);
    const span = { from: addDays(today, -DAYS_BACK), to: addDays(today, DAYS_AHEAD) };
    return calendarFeed(await this.calendar.between(reader, span), indiaDate(now));
  }

  private async readerOf(secret: string, now: Date): Promise<StaffPrincipal | null> {
    const token = await this.tokens.find(secret, now);
    const reader = token && (await this.principals.staff(token.userId));
    if (!token || !reader || !listReach(reader, "projects.wedding_projects.read")) return null;
    await this.tokens.keep(token, now);
    return reader;
  }
}
