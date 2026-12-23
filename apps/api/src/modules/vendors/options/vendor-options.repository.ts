import { Injectable } from "@nestjs/common";
import { VENDOR_GOING_AHEAD, type VendorAssignmentStatus, type VendorDecision } from "@ampm/core";

import type { RecordScope } from "../../../db/scoping.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const NAMED = { select: { id: true, name: true } } as const;
const FUNCTION = {
  select: { id: true, name: true, functionDate: true, status: true, deletedAt: true },
} as const;

/** A vendor of a wedding with the names it is read by. No contact, rating or paper of the vendor's is read with it. */
const OPTION_SELECT = {
  id: true,
  projectId: true,
  functionId: true,
  vendorId: true,
  scopeText: true,
  status: true,
  presentedAt: true,
  presentedBy: true,
  remindedAt: true,
  clientDecision: true,
  clientDecisionAt: true,
  clientDecisionComment: true,
  clientDecisionEvidenceId: true,
  cancelReason: true,
  internalNotes: true,
  isPick: true,
  shareContact: true,
  completionConfirmedAt: true,
  categoryId: true,
  createdBy: true,
  updatedAt: true,
  vendor: {
    select: {
      id: true,
      name: true,
      status: true,
      baseCity: true,
      serviceArea: true,
      descriptionClient: true,
    },
  },
  category: NAMED,
  weddingFunction: FUNCTION,
  project: { select: { accountId: true, dateFrom: true, dateTo: true } },
  decider: NAMED,
  recorder: NAMED,
  finisher: NAMED,
} as const satisfies Prisma.VendorAssignmentSelect;

export type VendorOptionRow = Prisma.VendorAssignmentGetPayload<{ select: typeof OPTION_SELECT }>;

const WEDDING_SELECT = {
  id: true,
  status: true,
  presentedAt: true,
  category: NAMED,
  weddingFunction: FUNCTION,
  project: { select: { id: true, name: true, dateFrom: true, dateTo: true } },
} as const satisfies Prisma.VendorAssignmentSelect;

export type VendorWeddingRow = Prisma.VendorAssignmentGetPayload<{ select: typeof WEDDING_SELECT }>;

/** A vendor to offer, before the family has seen it. */
export interface NewOption {
  readonly projectId: string;
  readonly functionId: string | null;
  readonly vendorId: string;
  readonly categoryId: string;
  readonly scopeText: string | null;
}

/** An answer of the family, and who at AMPM wrote it down for them. */
export interface VendorAnswer {
  readonly decision: VendorDecision;
  readonly comment: string | null;
  readonly decidedBy: string;
  readonly recordedBy: string | null;
  readonly evidenceDocumentId: string | null;
}

export interface OptionPatch {
  readonly functionId?: string | null;
  readonly scopeText?: string | null;
  readonly internalNotes?: string | null;
  readonly isPick?: boolean;
  readonly status?: VendorAssignmentStatus;
  readonly cancelReason?: string;
  readonly presentedAt?: Date;
  readonly presentedBy?: string;
  readonly remindedAt?: Date;
  readonly shareContact?: boolean;
  readonly completionConfirmedAt?: Date;
  readonly completionConfirmedBy?: string;
}

/** What the family goes ahead with: these keep a vendor's days. */
const GOING_AHEAD: VendorAssignmentStatus[] = [...VENDOR_GOING_AHEAD];
/** Still the wedding's: neither turned down nor cancelled. */
const STANDING: VendorAssignmentStatus[] = ["option", "shortlisted", ...GOING_AHEAD, "completed"];

/** By what they do, then the day they do it, then the name; one for the whole wedding comes last. */
const IN_ORDER = [
  { category: { sortOrder: "asc" } },
  { category: { name: "asc" } },
  { weddingFunction: { functionDate: "asc" } },
  { vendor: { name: "asc" } },
  { id: "asc" },
] as const satisfies Prisma.VendorAssignmentOrderByWithRelationInput[];

/** Queries on `vendor_assignments`. The caller has shown that it reaches the wedding. */
@Injectable()
export class VendorOptionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(
    projectId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<VendorOptionRow[]> {
    return client.vendorAssignment.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [...IN_ORDER],
      select: OPTION_SELECT,
    });
  }

  /** Those the family was shown. */
  presented(projectId: string): Promise<VendorOptionRow[]> {
    return this.prisma.vendorAssignment.findMany({
      where: { projectId, presentedAt: { not: null }, deletedAt: null },
      orderBy: [...IN_ORDER],
      select: OPTION_SELECT,
    });
  }

  named(
    projectId: string,
    ids: readonly string[],
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<VendorOptionRow[]> {
    return client.vendorAssignment.findMany({
      where: { projectId, id: { in: [...ids] }, deletedAt: null },
      orderBy: [...IN_ORDER],
      select: OPTION_SELECT,
    });
  }

  find(
    projectId: string,
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<VendorOptionRow | null> {
    return client.vendorAssignment.findFirst({
      where: { id, projectId, deletedAt: null },
      select: OPTION_SELECT,
    });
  }

  /** Holds these still until the transaction ends, in one order, so two changes of one follow each other. */
  async lock(ids: readonly string[], tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`
      SELECT id FROM vendor_assignments WHERE id = ANY(${[...ids]}::uuid[]) ORDER BY id FOR UPDATE`;
  }

  /** Which of these vendors the wedding has for this work already, and hasn't let go. */
  async offered(
    { projectId, categoryId, functionId }: Omit<NewOption, "vendorId" | "scopeText">,
    vendorIds: readonly string[],
    tx: Prisma.TransactionClient,
  ): Promise<Set<string>> {
    const rows = await tx.vendorAssignment.findMany({
      where: {
        projectId,
        categoryId,
        functionId,
        vendorId: { in: [...vendorIds] },
        status: { in: STANDING },
        deletedAt: null,
      },
      select: { vendorId: true },
    });
    return new Set(rows.map(({ vendorId }) => vendorId));
  }

  async create(
    option: NewOption,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ readonly id: string }> {
    return tx.vendorAssignment.create({
      data: { ...option, createdBy: actorId },
      select: { id: true },
    });
  }

  async update(
    id: string,
    patch: OptionPatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.vendorAssignment.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }

  /** Writes the family's answer down, with where it leaves the vendor. */
  async answer(
    id: string,
    { decision, comment, decidedBy, recordedBy, evidenceDocumentId }: VendorAnswer,
    status: VendorAssignmentStatus,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.vendorAssignment.update({
      where: { id },
      data: {
        status,
        clientDecision: decision,
        clientDecisionAt: new Date(),
        clientDecisionBy: decidedBy,
        clientDecisionComment: comment,
        clientDecisionRecordedBy: recordedBy,
        clientDecisionEvidenceId: evidenceDocumentId,
        updatedBy: recordedBy ?? decidedBy,
      },
      select: { id: true },
    });
  }

  /**
   * The days on which other weddings go ahead with these vendors, whichever those weddings are: the caller says no
   * more than that there is one.
   */
  async elsewhere(
    vendorIds: readonly string[],
    exceptProjectId: string,
  ): Promise<Pick<VendorOptionRow, "vendorId" | "weddingFunction" | "project">[]> {
    if (vendorIds.length === 0) return [];
    return this.prisma.vendorAssignment.findMany({
      where: {
        vendorId: { in: [...new Set(vendorIds)] },
        projectId: { not: exceptProjectId },
        project: { deletedAt: null, isDemo: false, status: { not: "closed" } },
        status: { in: GOING_AHEAD },
        deletedAt: null,
        OR: [
          { functionId: null },
          { weddingFunction: { status: { not: "cancelled" }, deletedAt: null } },
        ],
      },
      select: {
        vendorId: true,
        weddingFunction: FUNCTION,
        project: { select: { accountId: true, dateFrom: true, dateTo: true } },
      },
    });
  }

  /** Those the wedding, or one of its functions, goes ahead with, and who offered each. */
  async goingAhead(
    projectId: string,
    functionId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<{ readonly vendorName: string; readonly createdBy: string | null }[]> {
    const rows = await tx.vendorAssignment.findMany({
      where: {
        projectId,
        ...(functionId && { functionId }),
        status: { in: GOING_AHEAD },
        deletedAt: null,
      },
      orderBy: [...IN_ORDER],
      select: { createdBy: true, vendor: { select: { name: true } } },
    });
    return rows.map(({ createdBy, vendor }) => ({ createdBy, vendorName: vendor.name }));
  }

  /** The weddings whose families chose these vendors, of those in reach, by the day each begins. */
  async chosen(
    vendorIds: readonly string[],
    { where, isDemo }: RecordScope,
  ): Promise<(VendorWeddingRow & { readonly vendorId: string })[]> {
    return this.prisma.vendorAssignment.findMany({
      where: {
        ...where,
        vendorId: { in: [...vendorIds] },
        status: { in: [...GOING_AHEAD, "completed"] },
        project: { deletedAt: null, ...(isDemo === undefined ? {} : { isDemo }) },
      },
      orderBy: [{ project: { dateFrom: "asc" } }, { id: "asc" }],
      select: { ...WEDDING_SELECT, vendorId: true },
    });
  }

  /** Whether a vendor was ever put on a wedding, whatever became of it. */
  async isUsed(vendorId: string, tx: Prisma.TransactionClient): Promise<boolean> {
    return (await tx.vendorAssignment.count({ where: { vendorId, deletedAt: null } })) > 0;
  }

  /** The weddings a vendor was offered for, of those in reach, the latest first. */
  async ofVendor(
    vendorId: string,
    { where, isDemo }: RecordScope,
    { limit, cursor }: { readonly limit: number; readonly cursor?: string | undefined },
  ): Promise<{ rows: VendorWeddingRow[]; nextCursor: string | null }> {
    const found = await this.prisma.vendorAssignment.findMany({
      where: {
        ...where,
        vendorId,
        project: { deletedAt: null, ...(isDemo === undefined ? {} : { isDemo }) },
      },
      orderBy: [{ project: { dateFrom: "desc" } }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: WEDDING_SELECT,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }
}
