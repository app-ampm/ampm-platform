import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { VersionPictures } from "../shown-versions/version-pictures.js";
import { assertDraft, versionIn } from "../shown-versions/version.types.js";
import { assertInUse, DesignWrites, type VersionAt } from "./design-writes.service.js";
import { DesignsRepository, type DesignRow } from "./designs.repository.js";

/** Refuses a change to the pictures of anything but a draft in use (AC-09.1). */
function assertTakesPictures(design: DesignRow, versionId: string): void {
  assertInUse(design);
  assertDraft(versionIn(design.versions, versionId));
}

/** The pictures of a design's version (AC-09.1, D-336). */
@Injectable()
export class DesignPictures extends VersionPictures<VersionAt> {
  constructor(
    private readonly records: WeddingRecords,
    private readonly designs: DesignsRepository,
    private readonly writes: DesignWrites,
    pictures: RecordPictures,
  ) {
    super("design_version", pictures);
  }

  protected async require(principal: Principal, access: Access, at: VersionAt): Promise<void> {
    await this.records.requireOpen(principal, access, at.projectId);
    const design = await this.designs.find({ id: at.designId, projectId: at.projectId });
    if (!design) throw errors.notFound();
    assertTakesPictures(design, at.versionId);
  }

  protected change<T>(
    principal: Principal,
    access: Access,
    at: VersionAt,
    change: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.writes.on(principal, access, at, ({ design, tx }) => {
      assertTakesPictures(design, at.versionId);
      return change(tx);
    });
  }
}
