import { Injectable } from "@nestjs/common";
import { addDays, indiaDay, type KeptWeddings } from "@ampm/core";

import { requestContext, type Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { SessionService } from "../../policy/session.service.js";
import { ConfigService } from "../admin/config/config.service.js";
import { toWeddingSummary } from "../projects/wedding-projects.view.js";
import { WeddingsNearby } from "../projects/weddings-nearby.repository.js";

/**
 * Which weddings a phone keeps for when there is no signal (D-412): those the person is on the team of, for a few days
 * around them. A Super Admin reads every wedding and keeps only their own. What is not on the list goes from the phone.
 */
@Injectable()
export class KeptWeddingsService {
  constructor(
    private readonly weddings: WeddingsNearby,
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

  private async signInEndsAt(): Promise<string | null> {
    const tokenId = requestContext.get()?.tokenId;
    const endsAt = tokenId === undefined ? null : await this.sessions.endsAt(tokenId);
    return endsAt?.toISOString() ?? null;
  }
}
