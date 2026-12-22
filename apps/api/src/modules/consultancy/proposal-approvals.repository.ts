import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { EnquiryRow } from "./enquiries.repository.js";

/** A proposal the client already has, on a wedding that was just made. */
export interface SharedProposal {
  readonly id: string;
  readonly versionNumber: number;
  readonly validUntil: Date | null;
  readonly createdBy: string | null;
}

/** A proposal, by the hotel it is from and the enquiry the team works on it through. */
export interface NamedProposal {
  readonly id: string;
  readonly enquiryId: string;
  readonly hotelId: string;
  readonly hotelName: string;
  /** The destination it is in. */
  readonly placeName: string;
}

/** Queries on `hotel_proposals.approval_id`: which approval asks about which version (D-317). */
@Injectable()
export class ProposalApprovalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Each proposal's hotel and enquiry, which name it in a list of approvals (the recorded read shortcut, D-063). */
  async named(proposalIds: readonly string[]): Promise<NamedProposal[]> {
    const proposals = await this.prisma.hotelProposal.findMany({
      where: { id: { in: [...proposalIds] }, deletedAt: null },
      select: { id: true, enquiryId: true, hotelId: true },
    });
    const hotels = await this.prisma.hotel.findMany({
      where: { id: { in: proposals.map(({ hotelId }) => hotelId) } },
      select: { id: true, name: true, destination: { select: { name: true } } },
    });
    const byId = new Map(hotels.map((hotel) => [hotel.id, hotel]));
    return proposals.map((proposal) => {
      const hotel = byId.get(proposal.hotelId);
      return {
        ...proposal,
        hotelName: hotel?.name ?? "",
        placeName: hotel?.destination.name ?? "",
      };
    });
  }

  /** The approval of the version this one replaces, whether or not it was answered; null for the first. */
  async approvalOf(
    proposalId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<string | null> {
    if (proposalId === null) return null;
    const row = await tx.hotelProposal.findUnique({
      where: { id: proposalId },
      select: { approvalId: true },
    });
    return row?.approvalId ?? null;
  }

  /**
   * Whether the enquiry is still on the wedding it was read on, and open, or still on none; and keeps it so
   * until the transaction ends: a wedding being made of it, or its closing, waits for the share.
   */
  async holdEnquiry(
    { id, projectId }: Pick<EnquiryRow, "id" | "projectId">,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM hotel_enquiries
      WHERE id = ${id}::uuid AND project_id IS NOT DISTINCT FROM ${projectId}::uuid
        AND (project_id IS NULL OR status <> 'closed') AND deleted_at IS NULL FOR SHARE`;
    return rows.length > 0;
  }

  /** The approvals of an enquiry's shared proposals. */
  async sharedApprovals(enquiryId: string, tx: Prisma.TransactionClient): Promise<string[]> {
    const rows = await tx.hotelProposal.findMany({
      where: { enquiryId, status: "shared", approvalId: { not: null }, deletedAt: null },
      select: { approvalId: true },
    });
    return rows.flatMap(({ approvalId }) => approvalId ?? []);
  }

  /**
   * Takes hold of the proposals shared on these enquiries that no approval asks about, until the transaction
   * ends: an answer given at the same moment waits, and then finds the approval there.
   */
  holdUnasked(
    enquiryIds: readonly string[],
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<SharedProposal[]> {
    return tx.hotelProposal.updateManyAndReturn({
      where: {
        enquiryId: { in: [...enquiryIds] },
        status: "shared",
        approvalId: null,
        deletedAt: null,
      },
      data: { updatedBy: actorId },
      select: { id: true, versionNumber: true, validUntil: true, createdBy: true },
    });
  }

  async askedBy(id: string, approvalId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.hotelProposal.update({ where: { id }, data: { approvalId } });
  }
}
