import { Injectable } from "@nestjs/common";
import {
  errors,
  type GuestHelpGiveRequest,
  type GuestHelpItem,
  type GuestHelpPeople,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingHands } from "../../projects/wedding-hands.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { HELP } from "../guest-reach.js";
import { GuestHelpNotices } from "./guest-help-notices.js";
import { GuestHelpRepository } from "./guest-help.repository.js";
import { GuestHelp, SETTLED, type GuestHelpRef } from "./guest-help.service.js";

/**
 * Who of the team has a guest's call for help (TW-57, D-370). Whoever answers guests on the wedding takes one, or gives
 * it to somebody else who does; having it is so that two people do not ring the same guest, and stops nobody.
 */
@Injectable()
export class GuestHelpHolding {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly hands: WeddingHands,
    private readonly help: GuestHelpRepository,
    private readonly calls: GuestHelp,
    private readonly notices: GuestHelpNotices,
    private readonly audit: GuestAudit,
  ) {}

  /** Whom one can be given to: everybody who may answer this wedding's guests. */
  async people(principal: Principal, access: Access, projectId: string): Promise<GuestHelpPeople> {
    await this.records.require(principal, access, projectId);
    return { items: [...(await this.choices(principal, projectId))] };
  }

  /** Gives one that waits to somebody, or takes it; whoever is given one by somebody else is told. */
  async give(
    principal: Principal,
    access: Access,
    ref: GuestHelpRef,
    { userId }: GuestHelpGiveRequest,
  ): Promise<GuestHelpItem> {
    const { projectId, helpId } = ref;
    await this.records.requireOpen(principal, access, projectId);
    const people = await this.choices(principal, projectId);
    if (!people.some(({ id }) => id === userId)) {
      throw errors.validation([{ path: "userId", message: "Choose somebody who answers guests" }]);
    }
    const actorId = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.help.find(projectId, helpId, tx);
      if (!row) throw errors.notFound();
      if (row.status !== "open") throw errors.conflict(SETTLED);
      if (row.assignee?.id === userId) {
        throw errors.conflict(`${row.assignee.name} has this one already`);
      }
      await this.help.give(helpId, userId, actorId, tx);
      const of = { entityType: "guest_support_request", entityId: helpId, projectId } as const;
      const after = { assignedUserId: userId };
      await this.audit.record({ action: "update", ...of, after }, tx);
    });
    if (userId !== actorId) await this.notices.given(projectId, userId);
    return this.calls.one(principal, access, ref);
  }

  private choices(principal: Principal, projectId: string) {
    return this.hands.choices(principal, `${HELP}.update`, { projectId });
  }
}
