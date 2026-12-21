import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";

/** A correction as the review shows it: its message is RESTRICTED-CONTACT, never logged or audited. */
export interface CorrectionRow {
  readonly id: string;
  readonly message: string;
  readonly createdAt: Date;
  readonly handledAt: Date | null;
}

const CORRECTION_SELECT = { id: true, message: true, createdAt: true, handledAt: true } as const;

/**
 * The staff side of a request's corrections (plan §4.6; data-model §5): one of a request, and whether
 * staff have dealt with it. The hotel form's own repository writes the message; this one never does.
 */
@Injectable()
export class HotelInfoRequestCorrectionsRepository {
  /** A correction of this request; null when there is none, or it was deleted. */
  findOnRequest(
    requestId: string,
    correctionId: string,
    tx: Prisma.TransactionClient,
  ): Promise<CorrectionRow | null> {
    return tx.hotelInfoRequestCorrection.findFirst({
      where: { id: correctionId, requestId, deletedAt: null },
      select: CORRECTION_SELECT,
    });
  }

  /** Records who dealt with it and when, or clears both. */
  setHandled(
    correctionId: string,
    handledAt: Date | null,
    by: string,
    tx: Prisma.TransactionClient,
  ): Promise<CorrectionRow> {
    return tx.hotelInfoRequestCorrection.update({
      where: { id: correctionId },
      data: { handledAt, handledBy: handledAt === null ? null : by, updatedBy: by },
      select: CORRECTION_SELECT,
    });
  }
}
