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
import { VERSION } from "./invitation-keys.js";
import { InvitationNotices } from "./invitation-notices.js";
import { InvitationVersionsRepository } from "./invitation-versions.repository.js";
import { InvitationWrites, versionsOf, type HeldInvitation } from "./invitation-writes.service.js";
import { InvitationsRepository, type InvitationRow } from "./invitations.repository.js";

type Tx = Prisma.TransactionClient;

/**
 * A version of an invitation as something a wedding's family approves (AC-09.7, D-338): what it is called, when it
 * takes no answer, and what the answer does to it. A yes settles the words and the pictures and does nothing else: no
 * recipient, no link and no message comes of it.
 */
@Injectable()
export class InvitationApprovalSubject implements ApprovalSubject, OnModuleInit {
  readonly recordType = VERSION;

  constructor(
    private readonly registry: ApprovalRegistry,
    private readonly invitations: InvitationsRepository,
    private readonly writes: InvitationWrites,
    private readonly table: InvitationVersionsRepository,
    private readonly versions: VersionSharing,
    private readonly notices: InvitationNotices,
    private readonly media: MediaService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  /** The name and the first picture; one that was put away keeps its name and shows nothing. */
  async describe(recordIds: readonly string[]): Promise<ReadonlyMap<string, ApprovalRecord>> {
    const rows = await this.invitations.named(recordIds);
    const inUse = rows.filter(({ invitation }) => invitation.status !== "closed");
    const covers = await this.media.clientCovers(
      VERSION,
      inUse.map(({ id }) => id),
      "client",
    );
    return new Map(
      rows.map(({ id, invitation }) => [
        id,
        {
          title: invitation.title,
          hotel: null,
          pictureUrl: covers.get(id) ?? null,
          amount: null,
          opens: { entityType: "invitation", entityId: invitation.id },
        },
      ]),
    );
  }

  /** An invitation stands as long as AMPM leaves it standing. */
  async lastDay(): Promise<null> {
    return null;
  }

  async assertAnswerable(recordId: string): Promise<void> {
    const { versions } = await this.require(recordId);
    if (versionIn(versions, recordId).status !== "shared") {
      throw errors.conflict("AMPM is no longer asking about this invitation");
    }
  }

  /** The wedding and then the invitation, as every change of it is made: a yes also ends the yes before it. */
  async prepare(recordId: string, tx: Tx): Promise<void> {
    await this.hold(recordId, tx);
  }

  async settle(outcome: ApprovalOutcome, tx: Tx): Promise<void> {
    const held = await this.hold(outcome.recordId, tx);
    await this.versions.settle(this.table, versionsOf(held), outcome);
    await this.writes.stand(held, outcome.recordedBy ?? outcome.approverUserId);
  }

  async announce({ recordId, recordedBy, requestedByUserId }: ApprovalOutcome): Promise<void> {
    const invitation = await this.invitations.ofVersion(recordId);
    if (!invitation) return;
    await this.notices.answered(invitation, { recordedBy, askedBy: requestedByUserId });
  }

  private async hold(versionId: string, tx: Tx): Promise<HeldInvitation> {
    const { projectId, id: invitationId } = await this.require(versionId, tx);
    return this.writes.hold({ projectId, invitationId }, tx);
  }

  private async require(versionId: string, tx?: Tx): Promise<InvitationRow> {
    const invitation = await this.invitations.ofVersion(versionId, tx);
    if (!invitation) throw errors.notFound();
    return invitation;
  }
}
