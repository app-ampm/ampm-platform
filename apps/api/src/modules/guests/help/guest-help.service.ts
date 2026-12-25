import { Injectable } from "@nestjs/common";
import {
  errors,
  type GuestHelpCloseRequest,
  type GuestHelpItem,
  type GuestHelpMatchRequest,
  type GuestHelpPage,
  type GuestHelpQuery,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { HouseholdsRepository } from "../households.repository.js";
import { GuestHelpRepository, type HelpRow } from "./guest-help.repository.js";
import { nameWords, toGuestHelp } from "./guest-help.view.js";

type Tx = Prisma.TransactionClient;

const SETTLED = "Somebody has settled this already. Look at it again.";
const NO_HOUSEHOLD = "This household is not on the list any more. Choose another.";

/** A call for help by its wedding: one named under another wedding is not there. */
export interface GuestHelpRef {
  readonly projectId: string;
  readonly helpId: string;
}

/**
 * The guests who need the RSVP team (TW-57, AC-10.12, D-364): whom the list does not know, and whose link has stopped.
 * To say which household somebody is lets their name and number open it; to say that they are nobody's closes it.
 */
@Injectable()
export class GuestHelp {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly help: GuestHelpRepository,
    private readonly households: HouseholdsRepository,
    private readonly audit: GuestAudit,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
    query: GuestHelpQuery,
  ): Promise<GuestHelpPage> {
    await this.records.require(principal, access, projectId);
    const { rows, nextCursor } = await this.help.list(projectId, query);
    return { items: await this.views(projectId, rows), nextCursor };
  }

  /** Says who they are. */
  match(
    principal: Principal,
    access: Access,
    ref: GuestHelpRef,
    { householdId: familyGroupId }: GuestHelpMatchRequest,
  ): Promise<GuestHelpItem> {
    return this.settle(principal, access, ref, async (tx, actorId, { status }) => {
      if (status !== "open") throw errors.conflict(SETTLED);
      if (!(await this.households.edited(ref.projectId, familyGroupId, tx))) {
        throw errors.validation([{ path: "householdId", message: NO_HOUSEHOLD }]);
      }
      const how = { status: "resolved", familyGroupId } as const;
      const row = await this.help.settle(ref.helpId, how, actorId, tx);
      return { row, after: { status: "resolved", householdId: familyGroupId } };
    });
  }

  /**
   * Closes it: they are nobody on the list. One that was matched can be closed too, when it was the wrong household:
   * the name and number open it no more, and whoever is on its pages by a shared link has to say again who they are.
   */
  close(
    principal: Principal,
    access: Access,
    ref: GuestHelpRef,
    { note: resolutionText }: GuestHelpCloseRequest,
  ): Promise<GuestHelpItem> {
    return this.settle(principal, access, ref, async (tx, actorId, { household }) => {
      if (household) await this.help.endSharedSessions(household.id, tx);
      const how = { status: "closed", resolutionText } as const;
      const row = await this.help.settle(ref.helpId, how, actorId, tx);
      return { row, after: { status: "closed" } };
    });
  }

  private async settle(
    principal: Principal,
    access: Access,
    { projectId, helpId }: GuestHelpRef,
    how: (
      tx: Tx,
      actorId: string,
      asked: HelpRow,
    ) => Promise<{ row: HelpRow; after: Record<string, unknown> }>,
  ): Promise<GuestHelpItem> {
    await this.records.requireOpen(principal, access, projectId);
    const settled = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.help.find(projectId, helpId, tx);
      if (!row) throw errors.notFound();
      if (row.status === "closed") throw errors.conflict(SETTLED);
      const done = await how(tx, staffId(principal), row);
      const of = { entityType: "guest_support_request", entityId: helpId, projectId } as const;
      await this.audit.record({ action: "update", ...of, after: done.after }, tx);
      return done.row;
    });
    return toGuestHelp(settled, []);
  }

  /** The calls with the households each could be about. */
  private async views(projectId: string, rows: readonly HelpRow[]): Promise<GuestHelpItem[]> {
    const open = rows.filter(({ status }) => status === "open");
    if (open.length === 0) return rows.map((row) => toGuestHelp(row, []));
    const phones = open.map(({ claimedPhone }) => claimedPhone);
    const words = open.flatMap(({ claimedName }) => nameWords(claimedName));
    const guests = await this.help.like(projectId, phones, [...new Set(words)]);
    return rows.map((row) => toGuestHelp(row, guests));
  }
}
