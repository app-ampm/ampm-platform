import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { VersionPictures } from "../shown-versions/version-pictures.js";
import { assertDraft, versionIn } from "../shown-versions/version.types.js";
import { VERSION } from "./invitation-keys.js";
import { assertInUse, InvitationWrites, type VersionAt } from "./invitation-writes.service.js";
import { InvitationsRepository, type InvitationRow } from "./invitations.repository.js";

/** Refuses a change to the pictures of anything but a draft in use. */
function assertTakesPictures(invitation: InvitationRow, versionId: string): void {
  assertInUse(invitation);
  assertDraft(versionIn(invitation.versions, versionId));
}

/** The pictures of an invitation's version (D-338): its cards, and the one that goes out with a message. */
@Injectable()
export class InvitationPictures extends VersionPictures<VersionAt> {
  constructor(
    private readonly records: WeddingRecords,
    private readonly invitations: InvitationsRepository,
    private readonly writes: InvitationWrites,
    pictures: RecordPictures,
  ) {
    super(VERSION, pictures);
  }

  protected async require(principal: Principal, access: Access, at: VersionAt): Promise<void> {
    const { projectId, invitationId: id, versionId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const invitation = await this.invitations.find({ id, projectId });
    if (!invitation) throw errors.notFound();
    assertTakesPictures(invitation, versionId);
  }

  protected change<T>(
    principal: Principal,
    access: Access,
    at: VersionAt,
    change: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.writes.on(principal, access, at, ({ invitation, tx }) => {
      assertTakesPictures(invitation, at.versionId);
      return change(tx);
    });
  }
}
