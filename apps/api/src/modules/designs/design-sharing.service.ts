import { Injectable } from "@nestjs/common";
import { errors, type DesignDetail, type VersionShareRequest } from "@ampm/core";
import { canBringDesignBack, canPutDesignAway } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ApprovalNotices } from "../approvals/approval-notices.js";
import { ApprovalRequests } from "../approvals/approval-requests.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { VersionSharing } from "../shown-versions/version-sharing.service.js";
import { assertDraft, assertWaiting, versionIn } from "../shown-versions/version.types.js";
import { DesignVersionsRepository } from "./design-versions.repository.js";
import {
  assertInUse,
  DesignWrites,
  versionsOf,
  type DesignAt,
  type HeldDesign,
  type VersionAt,
} from "./design-writes.service.js";
import { DesignsRepository } from "./designs.repository.js";
import { Designs } from "./designs.service.js";

const RECORD = "design_version";

/** Refuses a design for a function that no longer goes ahead: there is nothing left to say yes to. */
function assertStillWanted({ design: { weddingFunction: fn } }: HeldDesign): void {
  if (fn?.status === "cancelled") {
    throw errors.conflict(`${fn.name} is cancelled, so its design can’t be shared`);
  }
}

/**
 * Showing a version to the family and taking it back, and putting a design away (AC-09.1, D-336). What that does to
 * the versions is `VersionSharing`'s; when a design may be shown, and where it then stands, is said here.
 */
@Injectable()
export class DesignSharing {
  constructor(
    private readonly records: WeddingRecords,
    private readonly designs: Designs,
    private readonly rows: DesignsRepository,
    private readonly writes: DesignWrites,
    private readonly table: DesignVersionsRepository,
    private readonly versions: VersionSharing,
    private readonly requests: ApprovalRequests,
    private readonly notices: ApprovalNotices,
  ) {}

  async share(
    principal: Principal,
    access: Access,
    at: VersionAt,
    { answerBy }: VersionShareRequest,
  ): Promise<DesignDetail> {
    await this.records.require(principal, access, at.projectId);
    const design = await this.rows.find({ id: at.designId, projectId: at.projectId });
    if (!design) throw errors.notFound();
    assertDraft(versionIn(design.versions, at.versionId));
    const actorId = staffId(principal);
    const terms = await this.requests.terms(at.projectId, RECORD, { answerBy, lastDay: null });
    await this.writes.on(principal, access, at, async (held) => {
      assertInUse(held.design);
      const version = versionIn(held.design.versions, at.versionId);
      assertDraft(version);
      assertStillWanted(held);
      await this.versions.show(this.table, versionsOf(held), version, { terms, actorId });
      await this.writes.stand(held, actorId);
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
      const version = versionIn(held.design.versions, at.versionId);
      assertWaiting(version);
      await this.versions.takeBack(this.table, versionsOf(held), version, actorId);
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
      if (waiting) {
        await this.versions.takeBack(this.table, versionsOf(held), waiting, actorId);
      }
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
