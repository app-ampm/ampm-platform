import { Injectable } from "@nestjs/common";
import { errors, type DesignDetail, type DesignShareRequest } from "@ampm/core";
import { canBringDesignBack, canPutDesignAway } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ApprovalNotices } from "../approvals/approval-notices.js";
import { ApprovalRequests, type ApprovalTerms } from "../approvals/approval-requests.service.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { picturesOf } from "./design-keys.js";
import { DesignVersionsRepository, type VersionMove } from "./design-versions.repository.js";
import {
  assertDraft,
  assertInUse,
  DesignWrites,
  versionOf,
  type DesignAt,
  type HeldDesign,
  type VersionAt,
} from "./design-writes.service.js";
import { DesignsRepository, type DesignVersionRow } from "./designs.repository.js";
import { Designs } from "./designs.service.js";

const RECORD = "design_version";
const CHANGED = "This design changed a moment ago. Look again";

/** What the audit log calls each move. */
const actionOf = ({ status }: VersionMove) => {
  if (status === "shared") return "share";
  return status === "approved" ? "approve" : "update";
};

/** Refuses a design for a function that no longer goes ahead: there is nothing left to say yes to. */
function assertStillWanted({ design: { weddingFunction: fn } }: HeldDesign): void {
  if (fn?.status === "cancelled") {
    throw errors.conflict(`${fn.name} is cancelled, so its design can’t be shared`);
  }
}

/**
 * Showing a version to the family and taking it back, and putting a design away (AC-09.1, D-336). Sharing fixes the
 * version and its pictures and asks for the family's answer. The version that waited before it is asked about no
 * more; one they said yes to stands until they say yes to this one.
 */
@Injectable()
export class DesignSharing {
  constructor(
    private readonly records: WeddingRecords,
    private readonly designs: Designs,
    private readonly rows: DesignsRepository,
    private readonly writes: DesignWrites,
    private readonly versions: DesignVersionsRepository,
    private readonly pictures: RecordPictures,
    private readonly requests: ApprovalRequests,
    private readonly notices: ApprovalNotices,
  ) {}

  async share(
    principal: Principal,
    access: Access,
    at: VersionAt,
    { answerBy }: DesignShareRequest,
  ): Promise<DesignDetail> {
    await this.records.require(principal, access, at.projectId);
    const design = await this.rows.find({ id: at.designId, projectId: at.projectId });
    if (!design) throw errors.notFound();
    assertDraft(versionOf(design, at.versionId));
    const terms = await this.requests.terms(at.projectId, RECORD, { answerBy, lastDay: null });
    await this.writes.on(principal, access, at, async (held) => {
      assertInUse(held.design);
      const version = versionOf(held.design, at.versionId);
      assertDraft(version);
      assertStillWanted(held);
      await this.put(held, version, terms, staffId(principal));
    });
    await this.notices.askedTogether(at.projectId, [
      { recordType: RECORD, recordId: at.versionId },
    ]);
    return this.designs.detail(principal, at);
  }

  /** Takes back a version the family hasn't answered: they are asked no more, and see it no more. */
  async withdraw(principal: Principal, access: Access, at: VersionAt): Promise<DesignDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const version = versionOf(held.design, at.versionId);
      if (version.status !== "shared") {
        throw errors.conflict("The family isn’t deciding on this version");
      }
      await this.takeBack(held, version, actorId);
      await this.writes.stand(held, actorId);
    });
    return this.designs.detail(principal, at);
  }

  /** Puts a design away: the family sees nothing of it, and is asked nothing about it. */
  async archive(principal: Principal, access: Access, at: DesignAt): Promise<DesignDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { projectId, design, tx } = held;
      if (!canPutDesignAway(toPolicyPrincipal(principal), { projectId, status: design.status })) {
        throw errors.conflict("This design was put away already");
      }
      const waiting = design.versions.find(({ status }) => status === "shared");
      if (waiting) await this.takeBack(held, waiting, actorId);
      const place = { status: "archived", clientVisible: false } as const;
      await this.rows.update(design.id, place, actorId, tx);
      await this.recordPlace(held, place.status);
    });
    return this.designs.detail(principal, at);
  }

  /** Brings one back to where its versions have it, and to the family with whatever they were shown before. */
  async restore(principal: Principal, access: Access, at: DesignAt): Promise<DesignDetail> {
    await this.writes.on(principal, access, at, async (held) => {
      const { projectId, design } = held;
      if (!canBringDesignBack(toPolicyPrincipal(principal), { projectId, status: design.status })) {
        throw errors.conflict("This design is in use already");
      }
      await this.writes.stand(held, staffId(principal));
      await this.recordPlace(held, "in_use");
    });
    return this.designs.detail(principal, at);
  }

  /** Moves a version on, and writes it down; 409 when somebody moved it meanwhile. */
  async move(
    held: HeldDesign,
    version: DesignVersionRow,
    to: VersionMove,
    actorId: string,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    if (!(await this.versions.move(version, to, actorId, held.tx))) throw errors.conflict(CHANGED);
    await this.writes.record(held, "design_version", {
      action: actionOf(to),
      entityId: version.id,
      before: { status: version.status },
      after: { ...to, ...extra },
    });
  }

  private async put(
    held: HeldDesign,
    version: DesignVersionRow,
    terms: ApprovalTerms,
    actorId: string,
  ): Promise<void> {
    const { projectId, tx } = held;
    const pictureIds = await this.pictures.show(picturesOf(version.id), actorId, tx);
    const replaces = await this.replaceEarlier(held, actorId);
    const approvalId = await this.requests.open(
      {
        projectId,
        recordType: RECORD,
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
    await this.move(held, version, { status: "shared", ...shared }, actorId, { pictureIds });
    await this.writes.stand(held, actorId);
  }

  /**
   * The version this one takes the place of, whether the family answered it or not; there is one at most, for each
   * replaced the one before it. Answers its approval, which ends with it.
   */
  private async replaceEarlier(held: HeldDesign, actorId: string): Promise<string | null> {
    const over = held.design.versions.find(({ status }) =>
      ["shared", "rejected", "revision_requested"].includes(status),
    );
    if (!over?.approvalId) return null;
    await this.requests.end([over.approvalId], "replaced", actorId, held.tx);
    await this.move(held, over, { status: "superseded" }, actorId);
    return over.approvalId;
  }

  private async takeBack(held: HeldDesign, version: DesignVersionRow, actorId: string) {
    if (version.approvalId !== null) {
      await this.requests.end([version.approvalId], "closed", actorId, held.tx);
    }
    await this.pictures.hide(picturesOf(version.id), actorId, held.tx);
    await this.move(held, version, { status: "withdrawn" }, actorId);
  }

  private recordPlace(held: HeldDesign, status: "archived" | "in_use"): Promise<void> {
    const { id, status: before } = held.design;
    return this.writes.record(held, "design_item", {
      action: "update",
      entityId: id,
      before: { status: before },
      after: { status },
    });
  }
}
