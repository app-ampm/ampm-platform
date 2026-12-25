import { Injectable } from "@nestjs/common";
import {
  errors,
  type GuestHelpCloseRequest,
  type GuestHelpCounts,
  type GuestHelpItem,
  type GuestHelpMatchRequest,
  type GuestHelpPage,
  type GuestHelpQuery,
  type GuestHelpSortRequest,
} from "@ampm/core";
import { hasTransition } from "@ampm/policy";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { HouseholdsRepository } from "../households.repository.js";
import { GuestHelpRepository, type HelpRow } from "./guest-help.repository.js";
import { claimIn, nameWords, toGuestHelp } from "./guest-help.view.js";

type Tx = Prisma.TransactionClient;

export const SETTLED = "Somebody has settled this already. Look at it again.";
const ENTITY = "guest_support_request";
const IS_KNOWN = "We know whose this is already. Mark it as sorted when it is done.";
const IS_CLAIM = "Say whose household this is, or close it.";
const NO_HOUSEHOLD = "This household is not on the list any more. Choose another.";

/** A call for help by its wedding: one named under another wedding is not there. */
export interface GuestHelpRef {
  readonly projectId: string;
  readonly helpId: string;
}

/**
 * The guests who need the RSVP team (TW-57, AC-10.12, AC-10.13, D-364, D-365): whom the list does not know, whose link
 * has stopped, and what a household asks. To say which household somebody is lets their name and number open it; to say
 * that they are nobody's closes it.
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
    const { rows, nextCursor } = await this.help.list(projectId, staffId(principal), query);
    return { items: await this.views(projectId, rows), nextCursor };
  }

  async counts(principal: Principal, access: Access, projectId: string): Promise<GuestHelpCounts> {
    await this.records.require(principal, access, projectId);
    return this.help.counts(projectId, staffId(principal));
  }

  async one(
    principal: Principal,
    access: Access,
    { projectId, helpId }: GuestHelpRef,
  ): Promise<GuestHelpItem> {
    await this.records.require(principal, access, projectId);
    const row = await this.help.find(projectId, helpId);
    const [item] = row ? await this.views(projectId, [row]) : [];
    if (!item) throw errors.notFound();
    return item;
  }

  /** Says who somebody is whom we could not find. */
  match(
    principal: Principal,
    access: Access,
    ref: GuestHelpRef,
    { householdId: familyGroupId }: GuestHelpMatchRequest,
  ): Promise<GuestHelpItem> {
    return this.settle(principal, access, ref, async (tx, actorId, asked) => {
      if (!hasTransition(ENTITY, asked.status, "resolved")) throw errors.conflict(SETTLED);
      if (claimIn(asked) === null) throw errors.conflict(IS_KNOWN);
      if (!(await this.households.edited(ref.projectId, familyGroupId, tx))) {
        throw errors.validation([{ path: "householdId", message: NO_HOUSEHOLD }]);
      }
      const how = { status: "resolved", familyGroupId } as const;
      const row = await this.help.settle(ref.helpId, how, actorId, tx);
      return { row, after: { status: "resolved", householdId: familyGroupId } };
    });
  }

  /** What a household asked is done. */
  sort(
    principal: Principal,
    access: Access,
    ref: GuestHelpRef,
    { note: resolutionText }: GuestHelpSortRequest,
  ): Promise<GuestHelpItem> {
    return this.settle(principal, access, ref, async (tx, actorId, asked) => {
      if (!hasTransition(ENTITY, asked.status, "resolved")) throw errors.conflict(SETTLED);
      if (claimIn(asked) !== null) throw errors.conflict(IS_CLAIM);
      const how = { status: "resolved", resolutionText } as const;
      const row = await this.help.settle(ref.helpId, how, actorId, tx);
      return { row, after: { status: "resolved" } };
    });
  }

  /**
   * Closes it: they are nobody on the list, or there is nothing to do. One that was matched can be closed too, when it
   * was the wrong household: the name and number open it no more, and whoever is on its pages by a shared link has to
   * say again who they are.
   */
  close(
    principal: Principal,
    access: Access,
    ref: GuestHelpRef,
    { note: resolutionText }: GuestHelpCloseRequest,
  ): Promise<GuestHelpItem> {
    return this.settle(principal, access, ref, async (tx, actorId, asked) => {
      const isClaim = claimIn(asked) !== null;
      if (!isClaim && asked.status !== "open") throw errors.conflict(SETTLED);
      if (isClaim && asked.household) await this.help.endSharedSessions(asked.household.id, tx);
      const undone = isClaim ? { familyGroupId: null } : {};
      const how = { status: "closed", resolutionText, ...undone } as const;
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
      if (!hasTransition(ENTITY, row.status, "closed")) throw errors.conflict(SETTLED);
      const done = await how(tx, staffId(principal), row);
      const of = { entityType: ENTITY, entityId: helpId, projectId } as const;
      await this.audit.record({ action: "update", ...of, after: done.after }, tx);
      return done.row;
    });
    return toGuestHelp(settled, []);
  }

  /** The calls with the households each could be about. */
  private async views(projectId: string, rows: readonly HelpRow[]): Promise<GuestHelpItem[]> {
    const waiting = rows.filter(({ status }) => status === "open");
    const open = waiting.map(claimIn).filter((claim) => claim !== null);
    if (open.length === 0) return rows.map((row) => toGuestHelp(row, []));
    const phones = open.map(({ claimedPhone }) => claimedPhone);
    const words = open.flatMap(({ claimedName }) => nameWords(claimedName));
    const guests = await this.help.like(projectId, phones, [...new Set(words)]);
    return rows.map((row) => toGuestHelp(row, guests));
  }
}
