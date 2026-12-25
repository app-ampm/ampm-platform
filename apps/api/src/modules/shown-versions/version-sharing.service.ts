import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import { AuditService } from "../../policy/audit.service.js";
import type { ApprovalOutcome } from "../approvals/approval-registry.js";
import { ApprovalRequests, type ApprovalTerms } from "../approvals/approval-requests.service.js";
import { RecordPictures, type ShowRule } from "../media/record-pictures.service.js";
import {
  versionIn,
  type HeldVersions,
  type VersionMove,
  type VersionRow,
  type VersionTable,
} from "./version.types.js";

const CHANGED = "This changed a moment ago. Look again";

/** What the audit log calls each move. */
const actionOf = ({ status }: VersionMove) => {
  if (status === "shared") return "share";
  return status === "approved" ? "approve" : "update";
};

/** What a version is shown with. */
interface Showing {
  readonly terms: ApprovalTerms;
  readonly actorId: string;
  readonly pictures?: ShowRule;
}

/**
 * Showing the family a version of something, taking it back, and what their answer does to it (AC-09.1): a design's
 * (D-336), an invitation's (D-338) and a menu's (D-378) alike. Sharing fixes the version and its pictures and asks for the family's
 * answer. The version that waited before it is asked about no more; one they said yes to stands until they say yes to
 * this one. The module that owns the record holds it, checks what is its own, and then says where the record stands.
 */
@Injectable()
export class VersionSharing {
  constructor(
    private readonly pictures: RecordPictures,
    private readonly requests: ApprovalRequests,
    private readonly audit: AuditService,
  ) {}

  /** Shows a draft, and asks. */
  async show(
    table: VersionTable,
    held: HeldVersions,
    version: VersionRow,
    { terms, actorId, pictures }: Showing,
  ): Promise<void> {
    const { projectId, tx } = held;
    const { recordType, picturesAs } = table;
    const shown = picturesAs && {
      pictureIds: await this.pictures.show(
        { ownerType: picturesAs, ownerId: version.id },
        actorId,
        tx,
        pictures,
      ),
    };
    const replaces = await this.replaceEarlier(table, held, actorId);
    const approvalId = await this.requests.open(
      {
        projectId,
        recordType,
        recordId: version.id,
        versionNumber: version.versionNumber,
        requestedByUserId: actorId,
        replaces,
      },
      terms,
      actorId,
      tx,
    );
    const shared = { sharedAt: new Date(), sharedBy: actorId, approvalId };
    await this.move(table, held, version, { status: "shared", ...shared }, actorId, shown ?? {});
  }

  /** Takes back a version the family hasn't answered: they are asked no more, and see it no more. */
  async takeBack(
    table: VersionTable,
    held: HeldVersions,
    version: VersionRow,
    actorId: string,
  ): Promise<void> {
    if (version.approvalId !== null) {
      await this.requests.end([version.approvalId], "closed", actorId, held.tx);
    }
    if (table.picturesAs) {
      const owner = { ownerType: table.picturesAs, ownerId: version.id };
      await this.pictures.hide(owner, actorId, held.tx);
    }
    await this.move(table, held, version, { status: "withdrawn" }, actorId);
  }

  /** Writes the family's answer on the version it is about; a yes also ends the yes before it. */
  async settle(
    table: VersionTable,
    held: HeldVersions,
    { recordId, decision: status, approverUserId, recordedBy }: ApprovalOutcome,
  ): Promise<void> {
    const version = versionIn(held.versions, recordId);
    const actorId = recordedBy ?? approverUserId;
    if (status === "approved") await this.endEarlierYes(table, held, version.approvalId, actorId);
    const to = { status, decidedAt: new Date(), decidedBy: approverUserId };
    await this.move(table, held, version, to, actorId);
  }

  /**
   * The version this one takes the place of, whether the family answered it or not; there is one at most, for each
   * replaced the one before it. Answers its approval, which ends with it.
   */
  private async replaceEarlier(
    table: VersionTable,
    held: HeldVersions,
    actorId: string,
  ): Promise<string | null> {
    const over = held.versions.find(({ status }) =>
      ["shared", "rejected", "revision_requested"].includes(status),
    );
    if (!over?.approvalId) return null;
    await this.requests.end([over.approvalId], "replaced", actorId, held.tx);
    await this.move(table, held, over, { status: "superseded" }, actorId);
    return over.approvalId;
  }

  /** The version they had agreed to gives way to the one they agree to now. */
  private async endEarlierYes(
    table: VersionTable,
    held: HeldVersions,
    approvalId: string | null,
    actorId: string,
  ): Promise<void> {
    const earlier = held.versions.find(({ status }) => status === "approved");
    if (!earlier) return;
    if (earlier.approvalId !== null && approvalId !== null) {
      await this.requests.giveWay(earlier.approvalId, approvalId, actorId, held.tx);
    }
    await this.move(table, held, earlier, { status: "superseded" }, actorId);
  }

  /** Moves a version on, and writes it down; 409 when somebody moved it meanwhile. */
  private async move(
    table: VersionTable,
    { projectId, tx }: HeldVersions,
    { id, status }: VersionRow,
    to: VersionMove,
    actorId: string,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    if (!(await table.move({ id, status }, to, actorId, tx))) throw errors.conflict(CHANGED);
    await this.audit.record(
      {
        action: actionOf(to),
        entityType: table.recordType,
        entityId: id,
        projectId,
        before: { status },
        after: { ...to, ...extra },
        maskImages: false,
      },
      tx,
    );
  }
}
