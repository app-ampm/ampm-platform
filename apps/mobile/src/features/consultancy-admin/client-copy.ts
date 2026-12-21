import type { HotelProposalClientView, HotelProposalInternalView } from "@ampm/core";

/**
 * A proposal as its client reads it, from the team's own copy: only the lines they see, and none of what
 * is the team's (our cost, the margin, who wrote or decided it). The preview draws this, never the team's
 * copy, so a figure kept to the team has no way onto it.
 *
 *   clientCopy(proposal).lines // the lines the client sees, without their visibility flag
 */
export function clientCopy(proposal: HotelProposalInternalView): HotelProposalClientView {
  return {
    id: proposal.id,
    enquiryId: proposal.enquiryId,
    hotelId: proposal.hotelId,
    versionNumber: proposal.versionNumber,
    status: proposal.status,
    validUntil: proposal.validUntil,
    clientTotal: proposal.clientTotal,
    currency: proposal.currency,
    documentId: proposal.documentId,
    sharedAt: proposal.sharedAt,
    decidedAt: proposal.decidedAt,
    supersedesProposalId: proposal.supersedesProposalId,
    createdAt: proposal.createdAt,
    updatedAt: proposal.updatedAt,
    lines: proposal.lines
      .filter((line) => line.clientVisible)
      .map(({ id, itemType, description, quantity, unitAmount, totalAmount }) => ({
        id,
        itemType,
        description,
        quantity,
        unitAmount,
        totalAmount,
      })),
  };
}
