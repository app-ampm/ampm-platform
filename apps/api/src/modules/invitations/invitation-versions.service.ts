import { Injectable } from "@nestjs/common";
import {
  errors,
  type InvitationDetail,
  type InvitationPicturesFrom,
  type InvitationVersionCreateRequest,
  type InvitationVersionUpdateRequest,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import type { PictureOwner } from "../media/record-pictures.repository.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { assertDraft, nextNumber, versionIn } from "../shown-versions/version.types.js";
import { picturesOf } from "./invitation-keys.js";
import { InvitationVersionsRepository } from "./invitation-versions.repository.js";
import { toStoredWords, toWords } from "./invitation-words.js";
import {
  assertInUse,
  InvitationWrites,
  type InvitationAt,
  type VersionAt,
} from "./invitation-writes.service.js";
import type { InvitationRow } from "./invitations.repository.js";
import { Invitations } from "./invitations.service.js";
import { agreedDesignVersion } from "./invitations.view.js";

/** Whose pictures a new version begins with; null for none. */
function picturesToCopy(
  invitation: InvitationRow,
  from: InvitationPicturesFrom,
): PictureOwner | null {
  if (from === "nothing") return null;
  if (from === "version_before") {
    const [before] = invitation.versions;
    if (!before) throw errors.conflict("There is no version before this one");
    return picturesOf(before.id);
  }
  const ownerId = agreedDesignVersion(invitation);
  if (ownerId === null) {
    throw errors.conflict("The family hasn’t agreed to a version of its design yet");
  }
  return { ownerType: "design_version", ownerId };
}

/**
 * The versions of an invitation while the team works on them (AC-09.7): one in the making at a time, which only the
 * team sees, and which can change or go until the family is shown it. Showing it is `InvitationSharing`.
 */
@Injectable()
export class InvitationVersions {
  constructor(
    private readonly invitations: Invitations,
    private readonly writes: InvitationWrites,
    private readonly versions: InvitationVersionsRepository,
    private readonly pictures: RecordPictures,
  ) {}

  async create(
    principal: Principal,
    access: Access,
    at: InvitationAt,
    { summary, words, picturesFrom }: InvitationVersionCreateRequest,
  ): Promise<InvitationDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { invitation, tx } = held;
      assertInUse(invitation);
      const versionNumber = nextNumber(invitation.versions);
      const from = picturesToCopy(invitation, picturesFrom);
      const said = { invitationId: invitation.id, versionNumber, summary };
      const id = await this.versions.create({ ...said, ...toStoredWords(words) }, actorId, tx);
      const pictureCount = from ? await this.pictures.copy(from, picturesOf(id), actorId, tx) : 0;
      await this.writes.record(held, "invitation_version", {
        action: "create",
        entityId: id,
        after: { ...said, words, picturesFrom, pictureCount },
      });
      await this.writes.stand(held, actorId);
    });
    return this.invitations.detail(at);
  }

  async update(
    principal: Principal,
    access: Access,
    at: VersionAt,
    { summary, words }: InvitationVersionUpdateRequest,
  ): Promise<InvitationDetail> {
    await this.writes.on(principal, access, at, async (held) => {
      assertInUse(held.invitation);
      const version = versionIn(held.invitation.versions, at.versionId);
      assertDraft(version);
      const before = { summary: version.summary, words: toWords(version) };
      const after = {
        summary: summary === undefined ? before.summary : summary,
        words: words ?? before.words,
      };
      const row = { summary: after.summary, ...toStoredWords(after.words) };
      await this.versions.update(version.id, row, staffId(principal), held.tx);
      await this.writes.record(held, "invitation_version", {
        action: "update",
        entityId: version.id,
        before,
        after,
      });
    });
    return this.invitations.detail(at);
  }

  /** Takes off a draft with its pictures. Its number is free again: the family never saw it. */
  async remove(principal: Principal, access: Access, at: VersionAt): Promise<InvitationDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { invitation, tx } = held;
      assertInUse(invitation);
      const version = versionIn(invitation.versions, at.versionId);
      assertDraft(version);
      const { id, versionNumber, summary } = version;
      await this.pictures.removeAll(picturesOf(id), actorId, tx);
      await this.versions.update(id, { deletedAt: new Date() }, actorId, tx);
      await this.writes.record(held, "invitation_version", {
        action: "delete",
        entityId: id,
        before: {
          invitationId: invitation.id,
          versionNumber,
          summary,
          words: toWords(version),
        },
      });
      await this.writes.stand(held, actorId);
    });
    return this.invitations.detail(at);
  }
}
