import { Injectable, type OnModuleInit } from "@nestjs/common";
import { errors } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import {
  ApprovalRegistry,
  type ApprovalOutcome,
  type ApprovalRecord,
  type ApprovalSubject,
} from "../approvals/approval-registry.js";
import { MediaService } from "../media/media.service.js";
import { VersionSharing } from "../shown-versions/version-sharing.service.js";
import { versionIn } from "../shown-versions/version.types.js";
import { DesignNotices } from "./design-notices.js";
import { DesignVersionsRepository } from "./design-versions.repository.js";
import { DesignWrites, versionsOf, type HeldDesign } from "./design-writes.service.js";
import { DesignsRepository, type DesignRow } from "./designs.repository.js";

type Tx = Prisma.TransactionClient;

/**
 * A version of a design as something a wedding's family approves (AC-09.1, D-336): what it is called, when it takes
 * no answer, and what the answer does to it.
 */
@Injectable()
export class DesignApprovalSubject implements ApprovalSubject, OnModuleInit {
  readonly recordType = "design_version";

  constructor(
    private readonly registry: ApprovalRegistry,
    private readonly designs: DesignsRepository,
    private readonly writes: DesignWrites,
    private readonly table: DesignVersionsRepository,
    private readonly versions: VersionSharing,
    private readonly notices: DesignNotices,
    private readonly media: MediaService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  /** The name and the first picture; one that was put away keeps its name and shows nothing. */
  async describe(recordIds: readonly string[]): Promise<ReadonlyMap<string, ApprovalRecord>> {
    const rows = await this.designs.named(recordIds);
    const inUse = rows.filter(({ design }) => design.status !== "archived").map(({ id }) => id);
    const covers = await this.media.clientCovers("design_version", inUse, "client");
    return new Map(
      rows.map(({ id, design }) => [
        id,
        {
          title: design.title,
          hotel: null,
          pictureUrl: covers.get(id) ?? null,
          amount: null,
          opens: { entityType: "design_item", entityId: design.id },
        },
      ]),
    );
  }

  /** A design stands as long as AMPM leaves it standing. */
  async lastDay(): Promise<null> {
    return null;
  }

  async assertAnswerable(recordId: string): Promise<void> {
    const { versions } = await this.require(recordId);
    const { status } = versionIn(versions, recordId);
    if (status !== "shared") throw errors.conflict("AMPM is no longer asking about this design");
  }

  /** The wedding and then the design, as every change of it is made: a yes also ends the yes before it. */
  async prepare(recordId: string, tx: Tx): Promise<void> {
    await this.hold(recordId, tx);
  }

  async settle(outcome: ApprovalOutcome, tx: Tx): Promise<void> {
    const held = await this.hold(outcome.recordId, tx);
    await this.versions.settle(this.table, versionsOf(held), outcome);
    await this.writes.stand(held, outcome.recordedBy ?? outcome.approverUserId);
  }

  async announce({ recordId, recordedBy, requestedByUserId }: ApprovalOutcome): Promise<void> {
    const design = await this.designs.ofVersion(recordId);
    if (design) await this.notices.answered(design, { recordedBy, askedBy: requestedByUserId });
  }

  private async hold(versionId: string, tx: Tx): Promise<HeldDesign> {
    const { projectId, id: designId } = await this.require(versionId, tx);
    return this.writes.hold({ projectId, designId }, tx);
  }

  private async require(versionId: string, tx?: Tx): Promise<DesignRow> {
    const design = await this.designs.ofVersion(versionId, tx);
    if (!design) throw errors.notFound();
    return design;
  }
}
