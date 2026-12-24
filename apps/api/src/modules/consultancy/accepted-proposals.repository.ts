import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** A hotel's proposal a wedding's family accepted, with what it costs them and what it costs AMPM. */
export interface AcceptedProposal {
  readonly id: string;
  readonly versionNumber: number;
  readonly hotel: { readonly id: string; readonly name: string };
  readonly clientTotalAmount: Prisma.Decimal;
  /** RESTRICTED-FINANCE: for what AMPM keeps of its costs, never for an answer to a client. */
  readonly internalTotalAmount: Prisma.Decimal;
  readonly decidedAt: Date | null;
  /** What the client was told it covers, a line each. */
  readonly covers: readonly string[];
}

/**
 * The proposals a wedding's family accepted, for the budget they become part of (D-323). An accepted proposal
 * is never revised, so its price stands.
 */
@Injectable()
export class AcceptedProposalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every one of them on the wedding, the first accepted first. */
  async on(
    projectId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<AcceptedProposal[]> {
    const proposals = await tx.hotelProposal.findMany({
      where: { status: "accepted", deletedAt: null, enquiry: { projectId, deletedAt: null } },
      orderBy: [{ decidedAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        versionNumber: true,
        hotelId: true,
        clientTotalAmount: true,
        internalTotalAmount: true,
        decidedAt: true,
        lines: {
          where: { clientVisible: true, deletedAt: null },
          orderBy: { id: "asc" },
          select: { description: true },
        },
      },
    });
    // The recorded read shortcut (D-063): a proposal names its hotel by id alone.
    const hotels = await tx.hotel.findMany({
      where: { id: { in: proposals.map(({ hotelId }) => hotelId) } },
      select: { id: true, name: true },
    });
    return proposals.flatMap(({ hotelId, lines, ...proposal }) => {
      const hotel = hotels.find(({ id }) => id === hotelId);
      return hotel
        ? [{ ...proposal, hotel, covers: lines.map(({ description }) => description) }]
        : [];
    });
  }
}
