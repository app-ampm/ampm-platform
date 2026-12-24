import { Injectable } from "@nestjs/common";
import { SIGNED_CONTRACT_STATUSES, type ContractParty, type ContractStatus } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { storedDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { SupplierColumns } from "./paper-suppliers.service.js";

const CONTRACT_SELECT = {
  id: true,
  projectId: true,
  partyType: true,
  hotelId: true,
  vendorName: true,
  vendorAssignmentId: true,
  hotelEnquiryId: true,
  title: true,
  amount: true,
  startDate: true,
  endDate: true,
  status: true,
  signedAt: true,
  documentId: true,
  endReason: true,
  internalNotes: true,
  updatedAt: true,
  hotel: { select: { name: true } },
  document: { select: { id: true, versionNumber: true, createdAt: true } },
  project: { select: { account: { select: { id: true, name: true } } } },
  lines: {
    where: { deletedAt: null },
    orderBy: [{ category: { sortOrder: "asc" } }, { createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      title: true,
      status: true,
      // A vendor's price the family is deciding on for it.
      vendorProposals: {
        where: { status: "shared", deletedAt: null },
        take: 1,
        select: { id: true },
      },
    },
  },
} as const satisfies Prisma.ContractSelect;

export type ContractRow = Prisma.ContractGetPayload<{ select: typeof CONTRACT_SELECT }>;

/** What the team writes of a contract: its amount in rupees, to the paisa, and its days as "2027-11-20". */
export interface ContractData extends SupplierColumns {
  readonly title: string;
  readonly amount: string;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly internalNotes: string | null;
}

/** The contracts of a wedding, or those that pay for one of its functions or one line of its budget. */
interface ContractsAbout {
  readonly projectId: string;
  readonly functionId?: string;
  readonly lineId?: string;
}

type ContractPatch = Partial<ContractData> & {
  readonly status?: ContractStatus;
  readonly signedAt?: string;
  readonly documentId?: string;
  readonly endReason?: string;
  readonly hotelEnquiryId?: string | null;
};

const toDay = (day: string | null): Date | null => (day === null ? null : storedDay(day));

/** The days of a write as their columns hold them. */
const inColumns = <T extends Pick<ContractPatch, "startDate" | "endDate" | "signedAt">>({
  startDate,
  endDate,
  signedAt,
  ...rest
}: T) => ({
  ...rest,
  ...(startDate === undefined ? {} : { startDate: toDay(startDate) }),
  ...(endDate === undefined ? {} : { endDate: toDay(endDate) }),
  ...(signedAt === undefined ? {} : { signedAt: storedDay(signedAt) }),
});

/** Neither carried out nor ended. */
const LIVE: ContractStatus[] = ["draft", "sent", "signed", "active"];

/** The one with the client first, then the newest. */
const IN_ORDER = [
  { partyType: "asc" },
  { createdAt: "desc" },
  { id: "desc" },
] as const satisfies Prisma.ContractOrderByWithRelationInput[];

/** Queries on `contracts`. The caller has shown that it reaches the wedding, and names whose it may read. */
@Injectable()
export class ContractsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(projectId: string, parties: readonly ContractParty[]): Promise<ContractRow[]> {
    return this.prisma.contract.findMany({
      where: { projectId, partyType: { in: [...parties] }, deletedAt: null },
      orderBy: [...IN_ORDER],
      select: CONTRACT_SELECT,
    });
  }

  find(
    projectId: string,
    id: string,
    parties: readonly ContractParty[],
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<ContractRow | null> {
    return tx.contract.findFirst({
      where: { id, projectId, partyType: { in: [...parties] }, deletedAt: null },
      select: CONTRACT_SELECT,
    });
  }

  /**
   * The wedding's that are still to be signed or carried out, by title and by who wrote each; of one function,
   * or of one line, those that pay for it.
   */
  live(
    { projectId, functionId, lineId }: ContractsAbout,
    tx: Prisma.TransactionClient,
  ): Promise<{ title: string; createdBy: string | null }[]> {
    const pays = { ...(functionId && { functionId }), ...(lineId && { id: lineId }) };
    const lines = functionId || lineId ? { some: { ...pays, deletedAt: null } } : undefined;
    return tx.contract.findMany({
      where: { projectId, status: { in: LIVE }, deletedAt: null, ...(lines && { lines }) },
      orderBy: [...IN_ORDER],
      select: { title: true, createdBy: true },
    });
  }

  /** Those with these vendors of a wedding that stand so. */
  withVendors(
    optionIds: readonly string[],
    statuses: readonly ContractStatus[],
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    return tx.contract.findMany({
      where: {
        vendorAssignmentId: { in: [...optionIds] },
        status: { in: [...statuses] },
        deletedAt: null,
      },
      orderBy: { id: "asc" },
      select: {
        id: true,
        projectId: true,
        vendorAssignmentId: true,
        status: true,
        amount: true,
      },
    });
  }

  count(projectId: string, tx: Prisma.TransactionClient): Promise<number> {
    return tx.contract.count({ where: { projectId, deletedAt: null } });
  }

  /** Another contract with a hotel about the same enquiry that both sides have signed, or null. */
  async alsoSigned(
    enquiryId: string,
    exceptId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string | null> {
    const row = await tx.contract.findFirst({
      where: {
        hotelEnquiryId: enquiryId,
        id: { not: exceptId },
        status: { in: [...SIGNED_CONTRACT_STATUSES] },
        deletedAt: null,
      },
      orderBy: { signedAt: "desc" },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  async create(
    contract: ContractData & {
      readonly projectId: string;
      readonly partyType: ContractParty;
      readonly hotelEnquiryId: string | null;
    },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const { startDate, endDate, ...rest } = contract;
    const days = { startDate: toDay(startDate), endDate: toDay(endDate) };
    const data = { ...rest, ...days, createdBy: actorId };
    return (await tx.contract.create({ data, select: { id: true } })).id;
  }

  async update(
    id: string,
    patch: ContractPatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.contract.update({ where: { id }, data: { ...inColumns(patch), updatedBy: actorId } });
  }
}
