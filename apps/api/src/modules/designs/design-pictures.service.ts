import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_DESIGN_PICTURES,
  type DesignPicture,
  type DesignPictureCreateRequest,
  type DesignPictureUpdateRequest,
  type DesignRemoved,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { picturesOf } from "./design-keys.js";
import {
  assertDraft,
  assertInUse,
  DesignWrites,
  versionOf,
  type HeldDesign,
  type VersionAt,
} from "./design-writes.service.js";
import { DesignsRepository, type DesignRow } from "./designs.repository.js";
import { toPicture } from "./designs.view.js";

/** One picture of a version. */
export interface PictureAt extends VersionAt {
  readonly mediaId: string;
}

/** Refuses a change to the pictures of anything but a draft in use (AC-09.1). */
function assertTakesPictures(design: DesignRow, versionId: string): void {
  assertInUse(design);
  assertDraft(versionOf(design, versionId));
}

/**
 * The pictures of a version (AC-09.1, D-336): added, captioned and taken off while it is a draft, and shown to the
 * family with it. A picture that has arrived is never replaced, so what the family was shown is what AMPM keeps.
 */
@Injectable()
export class DesignPictures {
  constructor(
    private readonly records: WeddingRecords,
    private readonly designs: DesignsRepository,
    private readonly writes: DesignWrites,
    private readonly pictures: RecordPictures,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    at: VersionAt,
    picture: DesignPictureCreateRequest,
  ): Promise<DesignPicture> {
    const actorId = staffId(principal);
    const owner = picturesOf(at.versionId);
    const mediaId = await this.change(principal, access, at, ({ tx }) =>
      this.pictures.add(owner, picture, MAX_DESIGN_PICTURES, actorId, tx),
    );
    return this.one({ ...at, mediaId });
  }

  /**
   * Its bytes. They are checked and scanned outside any transaction, so the version is not held meanwhile: one
   * shared in between was shared without this picture, for a picture still on its way stops the sharing.
   */
  async upload(
    principal: Principal,
    access: Access,
    at: PictureAt,
    bytes: Buffer,
  ): Promise<DesignPicture> {
    await this.records.requireOpen(principal, access, at.projectId);
    const design = await this.designs.find({ id: at.designId, projectId: at.projectId });
    if (!design) throw errors.notFound();
    assertTakesPictures(design, at.versionId);
    await this.pictures.upload(picturesOf(at.versionId), at.mediaId, bytes, staffId(principal));
    return this.one(at);
  }

  async update(
    principal: Principal,
    access: Access,
    at: PictureAt,
    patch: DesignPictureUpdateRequest,
  ): Promise<DesignPicture> {
    const actorId = staffId(principal);
    const owner = picturesOf(at.versionId);
    await this.change(principal, access, at, ({ tx }) =>
      this.pictures.change(owner, at.mediaId, patch, actorId, tx),
    );
    return this.one(at);
  }

  async remove(principal: Principal, access: Access, at: PictureAt): Promise<DesignRemoved> {
    const actorId = staffId(principal);
    const owner = picturesOf(at.versionId);
    await this.change(principal, access, at, ({ tx }) =>
      this.pictures.remove(owner, at.mediaId, actorId, tx),
    );
    return { id: at.mediaId };
  }

  private change<T>(
    principal: Principal,
    access: Access,
    at: VersionAt,
    change: (held: HeldDesign) => Promise<T>,
  ): Promise<T> {
    return this.writes.on(principal, access, at, (held) => {
      assertTakesPictures(held.design, at.versionId);
      return change(held);
    });
  }

  private async one({ versionId, mediaId }: PictureAt): Promise<DesignPicture> {
    const rows = await this.pictures.list("design_version", [versionId]);
    const row = rows.find(({ id }) => id === mediaId);
    if (!row) throw errors.notFound();
    return toPicture(row);
  }
}
