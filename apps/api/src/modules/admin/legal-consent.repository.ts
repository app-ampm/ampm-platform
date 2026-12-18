import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { PrismaService } from "../../db/prisma.service.js";

/** One acceptance: the two versions a person was shown when they accepted, and when. */
export interface LegalAcceptanceRow {
  readonly id: string;
  readonly privacyVersion: string;
  readonly termsVersion: string;
  readonly acceptedAt: Date;
}

const SELECT = { id: true, privacyVersion: true, termsVersion: true, acceptedAt: true } as const;

/**
 * `legal_acceptances` (D-231), append-only: rows are created, never changed. A person's consent is their
 * latest row.
 */
@Injectable()
export class LegalConsentRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The person's latest acceptance, or null when they never accepted. */
  latest(userId: string): Promise<LegalAcceptanceRow | null> {
    return this.prisma.legalAcceptance.findFirst({
      where: { userId },
      orderBy: [{ acceptedAt: "desc" }, { id: "desc" }],
      select: SELECT,
    });
  }

  /** Records an acceptance of these versions now. */
  create(
    userId: string,
    versions: { readonly privacyVersion: string; readonly termsVersion: string },
    tx: Prisma.TransactionClient,
  ): Promise<LegalAcceptanceRow> {
    return tx.legalAcceptance.create({ data: { userId, ...versions }, select: SELECT });
  }
}
