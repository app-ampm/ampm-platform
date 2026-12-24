import { Injectable } from "@nestjs/common";
import {
  type DesignDetail,
  type DesignVersionCreateRequest,
  type DesignVersionUpdateRequest,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { assertDraft, nextNumber, versionIn } from "../shown-versions/version.types.js";
import { picturesOf } from "./design-keys.js";
import { DesignVersionsRepository } from "./design-versions.repository.js";
import {
  assertInUse,
  DesignWrites,
  type DesignAt,
  type VersionAt,
} from "./design-writes.service.js";
import { Designs } from "./designs.service.js";

/**
 * The versions of a design while the team works on them (AC-09.1): one in the making at a time, which only the team
 * sees, and which can change or go until the family is shown it. Showing it is `DesignSharing`.
 */
@Injectable()
export class DesignVersions {
  constructor(
    private readonly designs: Designs,
    private readonly writes: DesignWrites,
    private readonly versions: DesignVersionsRepository,
    private readonly pictures: RecordPictures,
  ) {}

  async create(
    principal: Principal,
    access: Access,
    at: DesignAt,
    { summary }: DesignVersionCreateRequest,
  ): Promise<DesignDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { design, tx } = held;
      assertInUse(design);
      const versionNumber = nextNumber(design.versions);
      const said = { designItemId: design.id, versionNumber, summary };
      const id = await this.versions.create(said, actorId, tx);
      await this.writes.record(held, "design_version", {
        action: "create",
        entityId: id,
        after: said,
      });
      await this.writes.stand(held, actorId);
    });
    return this.designs.detail(principal, at);
  }

  async update(
    principal: Principal,
    access: Access,
    at: VersionAt,
    { summary }: DesignVersionUpdateRequest,
  ): Promise<DesignDetail> {
    await this.writes.on(principal, access, at, async (held) => {
      assertInUse(held.design);
      const version = versionIn(held.design.versions, at.versionId);
      assertDraft(version);
      await this.versions.update(version.id, { summary }, staffId(principal), held.tx);
      await this.writes.record(held, "design_version", {
        action: "update",
        entityId: version.id,
        before: { summary: version.summary },
        after: { summary },
      });
    });
    return this.designs.detail(principal, at);
  }

  /** Takes off a draft with its pictures. Its number is free again: the family never saw it. */
  async remove(principal: Principal, access: Access, at: VersionAt): Promise<DesignDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { design, tx } = held;
      assertInUse(design);
      const { id, status, versionNumber, summary } = versionIn(design.versions, at.versionId);
      assertDraft({ status });
      await this.pictures.removeAll(picturesOf(id), actorId, tx);
      await this.versions.update(id, { deletedAt: new Date() }, actorId, tx);
      await this.writes.record(held, "design_version", {
        action: "delete",
        entityId: id,
        before: { designItemId: design.id, versionNumber, summary },
      });
      await this.writes.stand(held, actorId);
    });
    return this.designs.detail(principal, at);
  }
}
