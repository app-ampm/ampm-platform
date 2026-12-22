import { Injectable } from "@nestjs/common";
import type {
  HotelEnquiryClientView,
  HotelEnquiryProposalSummary,
  HotelEnquiryStatus,
  HotelProposalDecision,
  HotelProposalStatus,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { STAFF_VISIBLE_ENQUIRY } from "./enquiries.repository.js";

/**
 * What the staff views add to an enquiry row: who sent it, for which hotel, who holds it, and its newest
 * proposal.
 */
export interface EnquiryStaffExtras {
  readonly accountName: string | null;
  readonly hotelName: string | null;
  readonly assignedUserName: string | null;
  readonly latestProposal: HotelEnquiryProposalSummary | null;
}

export const NO_EXTRAS: EnquiryStaffExtras = {
  accountName: null,
  hotelName: null,
  assignedUserName: null,
  latestProposal: null,
};

/** What a client's view of an enquiry says of its proposal: their answer, or the day to give one by. */
type EnquiryAnswer = Pick<HotelEnquiryClientView, "proposalAnswer" | "answerBy">;

/** An enquiry with no proposal shared yet. */
const NO_ANSWER: EnquiryAnswer = { proposalAnswer: null, answerBy: null };

/** What the client views add to an enquiry row: its hotel's name, and where its proposal stands. */
export type EnquiryClientExtras = EnquiryAnswer & Pick<HotelEnquiryClientView, "hotelName">;

export const NO_CLIENT_EXTRAS: EnquiryClientExtras = { ...NO_ANSWER, hotelName: null };

/** A version's status as the client's answer: a replaced version is one AMPM is redoing for them. */
function decisionOf(status: HotelProposalStatus): HotelProposalDecision | null {
  if (status === "superseded") return "revision_requested";
  return status === "accepted" || status === "declined" || status === "revision_requested"
    ? status
    : null;
}

interface SharedVersion {
  readonly status: HotelProposalStatus;
  readonly validUntil: Date | null;
}

/** Where the newest shared version stands: only one that waits for the client has a day to answer by. */
function answerOf({ status, validUntil }: SharedVersion): EnquiryAnswer {
  const isWaiting = status === "shared";
  return {
    proposalAnswer: decisionOf(status),
    answerBy: isWaiting && validUntil ? validUntil.toISOString().slice(0, 10) : null,
  };
}

type EnquiryClientKeys = Pick<EnquiryKeys, "id" | "hotelId">;

interface EnquiryKeys {
  readonly id: string;
  readonly accountId: string;
  readonly hotelId: string;
  readonly assignedUserId: string | null;
}

/**
 * The read-side lookups the enquiry views need beside their rows (api.md repository layer: queries
 * only). One batched query per kind for a whole page, never one per row. The account's and the hotel's
 * names come from the CRM `client_accounts` and the Module C `hotels` tables, and the holder's from the
 * Module A `users` table: the same recorded cross-module read shortcut as `accountIdForUser` (D-063),
 * narrowed to the name column, to retire with it when a shared directory accessor lands. The latest
 * proposal and the stage counts are Module D's own.
 */
@Injectable()
export class EnquiryInsightsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The extras for each row, keyed by enquiry id. */
  async extrasFor(rows: readonly EnquiryKeys[]): Promise<Map<string, EnquiryStaffExtras>> {
    if (rows.length === 0) return new Map();
    const holderIds = rows.flatMap((row) => (row.assignedUserId ? [row.assignedUserId] : []));
    const [accounts, hotels, holders, proposals] = await Promise.all([
      this.accountNames(rows.map((row) => row.accountId)),
      this.hotelNames(rows.map((row) => row.hotelId)),
      this.userNames(holderIds),
      this.latestProposals(rows.map((row) => row.id)),
    ]);
    return new Map(
      rows.map((row) => [
        row.id,
        {
          accountName: accounts.get(row.accountId) ?? null,
          hotelName: hotels.get(row.hotelId) ?? null,
          assignedUserName: row.assignedUserId ? (holders.get(row.assignedUserId) ?? null) : null,
          latestProposal: proposals.get(row.id) ?? null,
        },
      ]),
    );
  }

  /** The client's extras for each row, keyed by enquiry id. */
  async clientExtrasFor(
    rows: readonly EnquiryClientKeys[],
  ): Promise<Map<string, EnquiryClientExtras>> {
    if (rows.length === 0) return new Map();
    const [answers, hotels] = await Promise.all([
      this.answersFor(rows.map((row) => row.id)),
      this.hotelNames(rows.map((row) => row.hotelId)),
    ]);
    return new Map(
      rows.map((row) => [
        row.id,
        { ...(answers.get(row.id) ?? NO_ANSWER), hotelName: hotels.get(row.hotelId) ?? null },
      ]),
    );
  }

  /** The same for one row. */
  async clientExtrasOf(row: EnquiryClientKeys): Promise<EnquiryClientExtras> {
    return (await this.clientExtrasFor([row])).get(row.id) ?? NO_CLIENT_EXTRAS;
  }

  /**
   * What the client last answered on each enquiry's proposal, or the day to answer by while the newest
   * version waits for them, by enquiry id (D-250); no entry while nothing is shared. A draft is AMPM's own,
   * so it is left out.
   */
  private async answersFor(enquiryIds: readonly string[]): Promise<Map<string, EnquiryAnswer>> {
    const newest = await this.prisma.hotelProposal.findMany({
      where: {
        enquiryId: { in: [...enquiryIds] },
        status: { not: "draft" },
        deletedAt: null,
      },
      orderBy: [{ enquiryId: "asc" }, { versionNumber: "desc" }],
      distinct: ["enquiryId"],
      select: { enquiryId: true, status: true, validUntil: true },
    });
    return new Map(newest.map((version) => [version.enquiryId, answerOf(version)]));
  }

  /** The extras for one row (an enquiry's detail, or the record a write returns). */
  async extrasOf(row: EnquiryKeys): Promise<EnquiryStaffExtras> {
    return (await this.extrasFor([row])).get(row.id) ?? NO_EXTRAS;
  }

  /** How many enquiries in scope hold each status; statuses with none are left out. */
  async countByStatus(
    scopeWhere: Prisma.HotelEnquiryWhereInput,
  ): Promise<ReadonlyMap<HotelEnquiryStatus, number>> {
    const groups = await this.prisma.hotelEnquiry.groupBy({
      by: ["status"],
      where: { AND: [scopeWhere, STAFF_VISIBLE_ENQUIRY], deletedAt: null },
      _count: { _all: true },
    });
    return new Map(groups.map((group) => [group.status, group._count._all]));
  }

  /** How many open enquiries in scope one person holds, or (null) nobody on the team holds yet. */
  async countOpenHeldBy(
    scopeWhere: Prisma.HotelEnquiryWhereInput,
    assignedUserId: string | null,
    openStatuses: readonly HotelEnquiryStatus[],
  ): Promise<number> {
    return this.prisma.hotelEnquiry.count({
      where: {
        AND: [scopeWhere, STAFF_VISIBLE_ENQUIRY],
        assignedUserId,
        status: { in: [...openStatuses] },
        deletedAt: null,
      },
    });
  }

  private async accountNames(ids: readonly string[]): Promise<Map<string, string>> {
    const accounts = await this.prisma.clientAccount.findMany({
      where: { id: { in: [...new Set(ids)] }, deletedAt: null },
      select: { id: true, name: true },
    });
    return new Map(accounts.map((account) => [account.id, account.name]));
  }

  /** Names only; a deleted user still names the enquiries they held, so it is not filtered out. */
  private async userNames(ids: readonly string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, name: true },
    });
    return new Map(users.map((user) => [user.id, user.name]));
  }

  /** The hotels' names in the order asked for; one that is gone is left out. */
  async hotelNamesInOrder(ids: readonly string[]): Promise<string[]> {
    const names = await this.hotelNames(ids);
    return ids.flatMap((id) => names.get(id) ?? []);
  }

  private async hotelNames(ids: readonly string[]): Promise<Map<string, string>> {
    const hotels = await this.prisma.hotel.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, name: true },
    });
    return new Map(hotels.map((hotel) => [hotel.id, hotel.name]));
  }

  /** The highest version per enquiry (Postgres DISTINCT ON through Prisma's `distinct`). */
  private async latestProposals(
    enquiryIds: readonly string[],
  ): Promise<Map<string, HotelEnquiryProposalSummary>> {
    const proposals = await this.prisma.hotelProposal.findMany({
      where: { enquiryId: { in: [...enquiryIds] }, deletedAt: null },
      orderBy: [{ enquiryId: "asc" }, { versionNumber: "desc" }],
      distinct: ["enquiryId"],
      select: { id: true, enquiryId: true, versionNumber: true, status: true },
    });
    return new Map(
      proposals.map((proposal) => [
        proposal.enquiryId,
        { id: proposal.id, versionNumber: proposal.versionNumber, status: proposal.status },
      ]),
    );
  }
}
