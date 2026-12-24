import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { RecordScope } from "../../../db/scoping.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const NAMED = { select: { id: true, name: true } } as const;

const QUOTE_SELECT = {
  id: true,
  vendorAssignmentId: true,
  versionNumber: true,
  amount: true,
  receivedOn: true,
  validUntil: true,
  documentId: true,
  internalNotes: true,
  updatedAt: true,
  author: NAMED,
  // Whether the family was shown a price built on it.
  proposals: { where: { sharedAt: { not: null }, deletedAt: null }, take: 1, select: { id: true } },
} as const satisfies Prisma.VendorQuoteSelect;

export type VendorQuoteRow = Prisma.VendorQuoteGetPayload<{ select: typeof QUOTE_SELECT }>;

const ELSEWHERE_SELECT = {
  id: true,
  vendorAssignmentId: true,
  versionNumber: true,
  amount: true,
  receivedOn: true,
  assignment: {
    select: {
      category: NAMED,
      weddingFunction: {
        select: { id: true, name: true, functionDate: true, status: true, deletedAt: true },
      },
      project: NAMED,
    },
  },
} as const satisfies Prisma.VendorQuoteSelect;

export type VendorWeddingQuoteRow = Prisma.VendorQuoteGetPayload<{
  select: typeof ELSEWHERE_SELECT;
}>;

/** What a quote says, as it is stored. */
export interface VendorQuoteData {
  readonly amount: string;
  readonly receivedOn: Date;
  readonly validUntil: Date | null;
  readonly internalNotes: string | null;
}

type QuotePatch = Partial<VendorQuoteData> & {
  readonly documentId?: string;
  readonly deletedAt?: Date;
};

/** Each vendor's latest first. */
const IN_ORDER = [
  { vendorAssignmentId: "asc" },
  { versionNumber: "desc" },
] as const satisfies Prisma.VendorQuoteOrderByWithRelationInput[];

/** Queries on `vendor_quotes` (RESTRICTED-FINANCE). The caller has shown that it reaches the wedding. */
@Injectable()
export class VendorQuotesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A wedding's, or one vendor's of them. */
  list(
    where: { readonly projectId: string; readonly vendorAssignmentId?: string },
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<VendorQuoteRow[]> {
    return tx.vendorQuote.findMany({
      where: { ...where, deletedAt: null },
      orderBy: [...IN_ORDER],
      select: QUOTE_SELECT,
    });
  }

  find(
    projectId: string,
    id: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<VendorQuoteRow | null> {
    return tx.vendorQuote.findFirst({
      where: { id, projectId, deletedAt: null },
      select: QUOTE_SELECT,
    });
  }

  /** The next version of what a vendor asks for its work; the number of one taken away is not used again. */
  async create(
    at: { readonly projectId: string; readonly vendorAssignmentId: string },
    data: VendorQuoteData,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ readonly id: string; readonly versionNumber: number }> {
    const { _max } = await tx.vendorQuote.aggregate({
      where: { vendorAssignmentId: at.vendorAssignmentId },
      _max: { versionNumber: true },
    });
    const versionNumber = (_max.versionNumber ?? 0) + 1;
    return tx.vendorQuote.create({
      data: { ...at, ...data, versionNumber, createdBy: actorId },
      select: { id: true, versionNumber: true },
    });
  }

  async update(
    id: string,
    patch: QuotePatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.vendorQuote.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }

  /** What one vendor asked on the weddings in reach, the newest first. */
  async ofVendor(
    vendorId: string,
    { where, isDemo }: RecordScope,
    { limit, cursor }: { readonly limit: number; readonly cursor?: string | undefined },
  ): Promise<{ rows: VendorWeddingQuoteRow[]; nextCursor: string | null }> {
    const project = { deletedAt: null, ...(isDemo === undefined ? {} : { isDemo }) };
    const found = await this.prisma.vendorQuote.findMany({
      where: { ...where, assignment: { vendorId, deletedAt: null, project } },
      orderBy: [{ receivedOn: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: ELSEWHERE_SELECT,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }
}
