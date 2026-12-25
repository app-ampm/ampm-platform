import { Injectable } from "@nestjs/common";
import type { Acknowledged, RsvpAskRequest } from "@ampm/core";

import { requestContext } from "../../../common/request-context.js";
import { GuestHelpClaims } from "../help/guest-help-claims.service.js";
import { RsvpLimits } from "./rsvp-limits.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";
import { RsvpStanding } from "./rsvp-standing.service.js";

/**
 * What a household writes to the RSVP team (GR-09, AC-10.13, D-365): a correction once its reply is sent, since nobody
 * but the team changes it from then on, and a question before.
 */
@Injectable()
export class RsvpAsks {
  constructor(
    private readonly standing: RsvpStanding,
    private readonly claims: GuestHelpClaims,
    private readonly limits: RsvpLimits,
  ) {}

  async ask(guest: GuestAtWork, request: RsvpAskRequest): Promise<Acknowledged> {
    const { projectId, householdId, link } = guest;
    await this.limits.allowAsk({ ip: requestContext.get()?.ip ?? null, householdId });
    await this.claims.ask({ projectId, linkId: link.id, householdId, ...request }, async (tx) =>
      (await this.standing.hold(guest, tx)) === null ? "question" : "correction",
    );
    return { ok: true };
  }
}
