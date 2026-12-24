import { Injectable } from "@nestjs/common";
import { areWordsWhole, errors, type InvitationDetail, type VersionShareRequest } from "@ampm/core";
import { canCloseInvitation, canReopenInvitation } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ApprovalNotices } from "../approvals/approval-notices.js";
import { ApprovalRequests } from "../approvals/approval-requests.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { VersionSharing } from "../shown-versions/version-sharing.service.js";
import { assertDraft, assertWaiting, versionIn } from "../shown-versions/version.types.js";
import { VERSION } from "./invitation-keys.js";
import { InvitationVersionsRepository } from "./invitation-versions.repository.js";
import { toWords } from "./invitation-words.js";
import {
  assertInUse,
  InvitationWrites,
  versionsOf,
  type HeldInvitation,
  type InvitationAt,
  type VersionAt,
} from "./invitation-writes.service.js";
import {
  InvitationsRepository,
  type InvitationRow,
  type InvitationVersionRow,
} from "./invitations.repository.js";
import { Invitations } from "./invitations.service.js";

/** An invitation is its words: it may go to the family with no picture yet, and never with words missing. */
const PICTURES = { mayHaveNone: true };
const NO_WORDS = "Write the words first: one text for everyone, or one for each side";

/** The draft that is about to be shown, or the 409 that says why it can't be. */
function assertShowable(invitation: InvitationRow, versionId: string): InvitationVersionRow {
  assertInUse(invitation);
  const version = versionIn(invitation.versions, versionId);
  assertDraft(version);
  if (!areWordsWhole(toWords(version))) throw errors.conflict(NO_WORDS);
  return version;
}

/**
 * Showing a version to the family and taking it back, and putting an invitation away (AC-09.7, D-338). What that does
 * to the versions is `VersionSharing`'s; when an invitation may be shown, and where it then stands, is said here.
 */
@Injectable()
export class InvitationSharing {
  constructor(
    private readonly records: WeddingRecords,
    private readonly invitations: Invitations,
    private readonly rows: InvitationsRepository,
    private readonly writes: InvitationWrites,
    private readonly table: InvitationVersionsRepository,
    private readonly versions: VersionSharing,
    private readonly requests: ApprovalRequests,
    private readonly notices: ApprovalNotices,
  ) {}

  async share(
    principal: Principal,
    access: Access,
    at: VersionAt,
    { answerBy }: VersionShareRequest,
  ): Promise<InvitationDetail> {
    const { projectId, invitationId: id, versionId } = at;
    await this.records.require(principal, access, projectId);
    const invitation = await this.rows.find({ id, projectId });
    if (!invitation) throw errors.notFound();
    assertShowable(invitation, versionId);
    const actorId = staffId(principal);
    const terms = await this.requests.terms(projectId, VERSION, { answerBy, lastDay: null });
    await this.writes.on(principal, access, at, async (held) => {
      const version = assertShowable(held.invitation, versionId);
      const showing = { terms, actorId, pictures: PICTURES };
      await this.versions.show(this.table, versionsOf(held), version, showing);
      await this.writes.stand(held, actorId);
    });
    await this.notices.askedTogether(projectId, [{ recordType: VERSION, recordId: versionId }]);
    return this.invitations.detail(at);
  }

  /** Takes back a version the family hasn't answered: they are asked no more, and see it no more. */
  async withdraw(principal: Principal, access: Access, at: VersionAt): Promise<InvitationDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const version = versionIn(held.invitation.versions, at.versionId);
      assertWaiting(version);
      await this.versions.takeBack(this.table, versionsOf(held), version, actorId);
      await this.writes.stand(held, actorId);
    });
    return this.invitations.detail(at);
  }

  /** Puts an invitation away: the family sees nothing of it, and is asked nothing about it. */
  async close(principal: Principal, access: Access, at: InvitationAt): Promise<InvitationDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { projectId, invitation, tx } = held;
      const { id, status, versions } = invitation;
      if (!canCloseInvitation(toPolicyPrincipal(principal), { projectId, status })) {
        throw errors.conflict("This invitation was put away already");
      }
      const waiting = versions.find((version) => version.status === "shared");
      if (waiting) await this.versions.takeBack(this.table, versionsOf(held), waiting, actorId);
      await this.rows.update(id, { status: "closed", clientVisible: false }, actorId, tx);
      await this.recordPlace(held, "closed");
    });
    return this.invitations.detail(at);
  }

  /** Brings one back to where its versions have it, and to the family with whatever they were shown before. */
  async reopen(principal: Principal, access: Access, at: InvitationAt): Promise<InvitationDetail> {
    await this.writes.on(principal, access, at, async (held) => {
      const { projectId, invitation } = held;
      const place = { projectId, status: invitation.status };
      if (!canReopenInvitation(toPolicyPrincipal(principal), place)) {
        throw errors.conflict("This invitation is in use already");
      }
      await this.writes.stand(held, staffId(principal));
      await this.recordPlace(held, "in_use");
    });
    return this.invitations.detail(at);
  }

  private recordPlace(held: HeldInvitation, status: "closed" | "in_use"): Promise<void> {
    const { id, status: before } = held.invitation;
    return this.writes.record(held, "invitation", {
      action: "update",
      entityId: id,
      before: { status: before },
      after: { status },
    });
  }
}
