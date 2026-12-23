import { Injectable, type OnModuleInit } from "@nestjs/common";
import { errors } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import {
  ApprovalRegistry,
  type ApprovalOutcome,
  type ApprovalRecord,
  type ApprovalSubject,
} from "../approvals/approval-registry.js";
import { ApprovalRequests } from "../approvals/approval-requests.service.js";
import { MediaService } from "../media/media.service.js";
import { DesignNotices } from "./design-notices.js";
import { DesignSharing } from "./design-sharing.service.js";
import { DesignWrites, versionOf, type HeldDesign } from "./design-writes.service.js";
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
    private readonly sharing: DesignSharing,
    private readonly requests: ApprovalRequests,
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
    const { status } = versionOf(await this.require(recordId), recordId);
    if (status !== "shared") throw errors.conflict("AMPM is no longer asking about this design");
  }

  /** The wedding and then the design, as every change of it is made: a yes also ends the yes before it. */
  async prepare(recordId: string, tx: Tx): Promise<void> {
    await this.hold(recordId, tx);
  }

  async settle(outcome: ApprovalOutcome, tx: Tx): Promise<void> {
    const { recordId, decision: status, approverUserId, recordedBy } = outcome;
    const held = await this.hold(recordId, tx);
    const version = versionOf(held.design, recordId);
    const actorId = recordedBy ?? approverUserId;
    if (status === "approved") await this.endEarlierYes(held, version.approvalId, actorId);
    const to = { status, decidedAt: new Date(), decidedBy: approverUserId };
    await this.sharing.move(held, version, to, actorId);
    await this.writes.stand(held, actorId);
  }

  async announce({ recordId, recordedBy, requestedByUserId }: ApprovalOutcome): Promise<void> {
    const design = await this.designs.ofVersion(recordId);
    if (design) await this.notices.answered(design, { recordedBy, askedBy: requestedByUserId });
  }

  /** The version they had agreed to gives way to the one they agree to now. */
  private async endEarlierYes(held: HeldDesign, approvalId: string | null, actorId: string) {
    const earlier = held.design.versions.find(({ status }) => status === "approved");
    if (!earlier) return;
    if (earlier.approvalId !== null && approvalId !== null) {
      await this.requests.giveWay(earlier.approvalId, approvalId, actorId, held.tx);
    }
    await this.sharing.move(held, earlier, { status: "superseded" }, actorId);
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
