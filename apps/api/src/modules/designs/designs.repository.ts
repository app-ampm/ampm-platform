import { Injectable } from "@nestjs/common";
import type { DesignCategory, DesignStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const NAMED = { select: { id: true, name: true } } as const;

const VERSION_SELECT = {
  id: true,
  versionNumber: true,
  summary: true,
  status: true,
  sharedAt: true,
  sender: NAMED,
  approvalId: true,
  approval: {
    select: { answerBy: true, decisions: { select: { approverUserId: true, comment: true } } },
  },
  decidedAt: true,
  decider: NAMED,
  updatedAt: true,
} as const satisfies Prisma.DesignVersionSelect;

const DESIGN_SELECT = {
  id: true,
  projectId: true,
  category: true,
  title: true,
  briefText: true,
  status: true,
  clientVisible: true,
  functionId: true,
  weddingFunction: {
    select: { id: true, name: true, status: true, functionType: { select: { typeKey: true } } },
  },
  ownerUserId: true,
  owner: NAMED,
  updatedAt: true,
  versions: {
    where: { deletedAt: null },
    orderBy: { versionNumber: "desc" },
    select: VERSION_SELECT,
  },
} as const satisfies Prisma.DesignItemSelect;

/** A design with every version of it that stands, the newest first. */
export type DesignRow = Prisma.DesignItemGetPayload<{ select: typeof DESIGN_SELECT }>;
export type DesignVersionRow = DesignRow["versions"][number];

/** What a design says of itself, as it is stored. */
export interface DesignData {
  readonly title: string;
  readonly category: DesignCategory;
  readonly functionId: string | null;
  readonly briefText: string | null;
  readonly ownerUserId: string;
}

/** What its versions make of a design. */
export interface DesignPlace {
  readonly status: DesignStatus;
  readonly clientVisible: boolean;
}

type Tx = Prisma.TransactionClient;

/** Queries on `design_items`. The caller has shown that it reaches the wedding. */
@Injectable()
export class DesignsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every design of a wedding, those put away included. */
  list(projectId: string): Promise<DesignRow[]> {
    return this.prisma.designItem.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      select: DESIGN_SELECT,
    });
  }

  /** Those of a wedding that its family can look at. */
  shown(projectId: string): Promise<DesignRow[]> {
    return this.prisma.designItem.findMany({
      where: { projectId, clientVisible: true, deletedAt: null },
      orderBy: { id: "asc" },
      select: DESIGN_SELECT,
    });
  }

  find(
    where: { readonly id: string; readonly projectId?: string; readonly clientVisible?: true },
    tx: Tx = this.prisma,
  ): Promise<DesignRow | null> {
    return tx.designItem.findFirst({
      where: { ...where, deletedAt: null },
      select: DESIGN_SELECT,
    });
  }

  /** The design a version is of. */
  async ofVersion(versionId: string, tx: Tx = this.prisma): Promise<DesignRow | null> {
    return tx.designItem.findFirst({
      where: { versions: { some: { id: versionId, deletedAt: null } }, deletedAt: null },
      select: DESIGN_SELECT,
    });
  }

  /** The designs of these versions, by the version, for a list of approvals. */
  named(versionIds: readonly string[]) {
    return this.prisma.designVersion.findMany({
      where: { id: { in: [...versionIds] }, deletedAt: null },
      select: { id: true, design: { select: { id: true, title: true, status: true } } },
    });
  }

  /** Those of the wedding, or of one of its functions, that are still worked on or stand, and whose they are. */
  standing(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<{ readonly title: string; readonly ownerUserId: string }[]> {
    return tx.designItem.findMany({
      where: {
        projectId,
        ...(functionId && { functionId }),
        status: { not: "archived" },
        deletedAt: null,
      },
      orderBy: { id: "asc" },
      select: { title: true, ownerUserId: true },
    });
  }

  /** Holds a design still until the transaction ends. */
  async lock(id: string, tx: Tx): Promise<void> {
    await tx.$queryRaw`SELECT id FROM design_items WHERE id = ${id}::uuid FOR UPDATE`;
  }

  count(projectId: string, tx: Tx): Promise<number> {
    return tx.designItem.count({ where: { projectId, deletedAt: null } });
  }

  async create(projectId: string, data: DesignData, actorId: string, tx: Tx): Promise<string> {
    const { id } = await tx.designItem.create({
      data: { projectId, ...data, createdBy: actorId, updatedBy: actorId },
      select: { id: true },
    });
    return id;
  }

  async update(
    id: string,
    patch: Partial<DesignData & DesignPlace> & { readonly deletedAt?: Date },
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await tx.designItem.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }
}
