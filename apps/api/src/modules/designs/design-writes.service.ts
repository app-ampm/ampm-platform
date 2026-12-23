import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";
import { designStanding } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { DesignsRepository, type DesignRow, type DesignVersionRow } from "./designs.repository.js";

type Tx = Prisma.TransactionClient;

/** One design on one wedding. */
export interface DesignAt {
  readonly projectId: string;
  readonly designId: string;
}

/** One version of it. */
export interface VersionAt extends DesignAt {
  readonly versionId: string;
}

/** A design held still by the transaction that changes it. */
export interface HeldDesign {
  readonly projectId: string;
  readonly design: DesignRow;
  readonly tx: Tx;
}

const FIXED =
  "The family was shown this version, so it stays as it is. Start a new version to change it.";
const PUT_AWAY = "This design was put away. Bring it back first.";

/** Refuses a change to anything but a draft (AC-09.1). */
export function assertDraft({ status }: Pick<DesignVersionRow, "status">): void {
  if (status !== "draft") throw errors.conflict(FIXED);
}

/** Refuses new work on a design that was put away. */
export function assertInUse({ status }: Pick<DesignRow, "status">): void {
  if (status === "archived") throw errors.conflict(PUT_AWAY);
}

/** The version among a design's own, or the 404 of one that is not there. */
export function versionOf({ versions }: DesignRow, versionId: string): DesignVersionRow {
  const version = versions.find(({ id }) => id === versionId);
  if (!version) throw errors.notFound();
  return version;
}

/** Whether the family can look at a version: it was shown to them, and AMPM did not take it back. */
const isSeen = ({ status }: DesignVersionRow): boolean =>
  status !== "draft" && status !== "withdrawn";

/**
 * What every change of a design goes through: the wedding is open and in reach, and it and the design are held until
 * the change is saved, in that order, as a family's answer is. Where the design then stands is never said by the
 * change: it is read off its versions.
 */
@Injectable()
export class DesignWrites {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly designs: DesignsRepository,
    private readonly audit: AuditService,
  ) {}

  async on<T>(
    principal: Principal,
    access: Access,
    at: DesignAt,
    change: (held: HeldDesign) => Promise<T>,
  ): Promise<T> {
    await this.records.requireOpen(principal, access, at.projectId);
    return this.prisma.$transaction(async (tx) => change(await this.hold(at, tx)));
  }

  /** The same inside a transaction of somebody else's, such as the one that saves the family's answer. */
  async hold({ projectId, designId: id }: DesignAt, tx: Tx): Promise<HeldDesign> {
    await this.records.hold(projectId, tx);
    await this.designs.lock(id, tx);
    const design = await this.designs.find({ id, projectId }, tx);
    if (!design) throw errors.notFound();
    return { projectId, design, tx };
  }

  /** Puts the design where its versions now have it, and shows it to the family or not. */
  async stand({ projectId, design: { id }, tx }: HeldDesign, actorId: string): Promise<void> {
    const design = await this.designs.find({ id, projectId }, tx);
    if (!design) throw errors.notFound();
    const status = designStanding(design.versions);
    const clientVisible = design.versions.some(isSeen);
    await this.designs.update(id, { status, clientVisible }, actorId, tx);
  }

  /** Every change of a design or a version is written down (permission-matrix §9). */
  async record(
    { projectId, tx }: Pick<HeldDesign, "projectId" | "tx">,
    entityType: "design_item" | "design_version",
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType, projectId, maskImages: false, ...event }, tx);
  }
}
