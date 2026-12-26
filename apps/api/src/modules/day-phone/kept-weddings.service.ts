import { Injectable } from "@nestjs/common";
import { addDays, errors, indiaDay, type KeptOwnWeddings, type KeptWeddings } from "@ampm/core";

import { requestContext, type Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { SessionService } from "../../policy/session.service.js";
import { ConfigService } from "../admin/config/config.service.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { toWeddingSummary } from "../projects/wedding-projects.view.js";
import { WeddingsNearby } from "../projects/weddings-nearby.repository.js";

/**
 * Which weddings a phone keeps for when there is no signal (D-412): those the person is on the team of, for a few days
 * around them. A Super Admin reads every wedding and keeps only their own. A family's phone keeps theirs, for the same
 * days (D-417). What is not on the list goes from the phone.
 */
@Injectable()
export class KeptWeddingsService {
  constructor(
    private readonly weddings: WeddingsNearby,
    private readonly ownWeddings: ClientWeddingsService,
    private readonly config: ConfigService,
    private readonly sessions: SessionService,
  ) {}

  async list(principal: Principal, { scope }: Access, now = new Date()): Promise<KeptWeddings> {
    const { daysBefore, daysAfter, closesAfterHours } = await this.config.get("wedding_day.phone");
    const today = indiaDay(now);
    const rows = await this.weddings.ofTeam(principal, scope, {
      startsBy: addDays(today, daysBefore),
      endsFrom: addDays(today, -daysAfter),
    });
    const reader = toPolicyPrincipal(principal);
    return {
      closesAfterHours,
      signInEndsAt: await this.signInEndsAt(),
      weddings: rows.map((row) => ({
        wedding: toWeddingSummary(row, reader),
        from: addDays(isoDay(row.dateFrom), -daysBefore),
        until: addDays(isoDay(row.dateTo), daysAfter),
      })),
    };
  }

  /** For one of the two who sign in for a family; a demo prospect's phone keeps nothing of the sample wedding. */
  async forFamily(principal: Principal, now = new Date()): Promise<KeptOwnWeddings> {
    if (principal.type !== "client") throw errors.notFound();
    const { daysBefore, daysAfter, closesAfterHours } = await this.config.get("wedding_day.phone");
    const today = indiaDay(now);
    const { items } = await this.ownWeddings.list(principal, now);
    const kept = items.map((wedding) => ({
      wedding,
      from: addDays(wedding.dateFrom, -daysBefore),
      until: addDays(wedding.dateTo, daysAfter),
    }));
    return {
      closesAfterHours,
      signInEndsAt: await this.signInEndsAt(),
      weddings: kept.filter(({ from, until }) => from <= today && today <= until),
    };
  }

  private async signInEndsAt(): Promise<string | null> {
    const tokenId = requestContext.get()?.tokenId;
    const endsAt = tokenId === undefined ? null : await this.sessions.endsAt(tokenId);
    return endsAt?.toISOString() ?? null;
  }
}
