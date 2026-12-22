import { Prisma } from "../../generated/prisma/client.js";
import type { ProposalRow } from "./proposals.repository.js";

/** A proposal row for the unit tests: version 1 of a draft, on enquiry `enq-1`, that needs no approval. */
export function makeProposal(over: Partial<ProposalRow> = {}): ProposalRow {
  return {
    id: "prop-1",
    enquiryId: "enq-1",
    hotelId: "hot-1",
    versionNumber: 1,
    status: "draft",
    validUntil: null,
    clientTotalAmount: new Prisma.Decimal("50000"),
    internalTotalAmount: new Prisma.Decimal("42000"),
    currency: "INR",
    documentId: null,
    sharedAt: null,
    decidedAt: null,
    decidedByUserId: null,
    approvalId: null,
    supersedesProposalId: null,
    createdBy: "sa-1",
    createdAt: new Date(),
    updatedAt: new Date(),
    lines: [
      {
        id: "l1",
        proposalId: "prop-1",
        itemType: "venue_rental",
        description: "Lawn",
        quantity: new Prisma.Decimal("1"),
        unitAmount: new Prisma.Decimal("10000"),
        totalAmount: new Prisma.Decimal("10000"),
        clientVisible: true,
      },
    ],
    ...over,
  };
}
