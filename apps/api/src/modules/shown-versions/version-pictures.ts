import {
  errors,
  MAX_VERSION_PICTURES,
  type RecordRemoved,
  type TeamPicture,
  type TeamPictureCreateRequest,
  type TeamPictureUpdateRequest,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import type { PictureOwner } from "../media/record-pictures.repository.js";
import type { RecordPictures } from "../media/record-pictures.service.js";
import { toTeamPicture } from "./team-version.view.js";
import type { VersionTable } from "./version.types.js";

/** One version on one wedding, and one of its pictures. */
interface VersionAt {
  readonly projectId: string;
  readonly versionId: string;
}
type PictureAt<At> = At & { readonly mediaId: string };

/**
 * The pictures of a version (AC-09.1): added, captioned and taken off while it is a draft, and shown to the family
 * with it. A picture that has arrived is never replaced, so what the family was shown is what AMPM keeps. The module
 * that owns the version says whose it is and when it takes a change.
 */
export abstract class VersionPictures<At extends VersionAt> {
  protected constructor(
    private readonly ownerType: NonNullable<VersionTable["picturesAs"]>,
    protected readonly pictures: RecordPictures,
  ) {}

  /** Refuses whoever may not change this version now, before anything is held. */
  protected abstract require(principal: Principal, access: Access, at: At): Promise<void>;

  /** Holds the version, refuses it unless it takes a change, and makes one. */
  protected abstract change<T>(
    principal: Principal,
    access: Access,
    at: At,
    change: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T>;

  async add(
    principal: Principal,
    access: Access,
    at: At,
    picture: TeamPictureCreateRequest,
  ): Promise<TeamPicture> {
    const actorId = staffId(principal);
    const owner = this.ownerOf(at);
    const mediaId = await this.change(principal, access, at, (tx) =>
      this.pictures.add(owner, picture, MAX_VERSION_PICTURES, actorId, tx),
    );
    return this.one(owner, mediaId);
  }

  /**
   * Its bytes. They are checked and scanned outside any transaction, so the version is not held meanwhile: one
   * shared in between was shared without this picture, for a picture still on its way stops the sharing.
   */
  async upload(
    principal: Principal,
    access: Access,
    at: PictureAt<At>,
    bytes: Buffer,
  ): Promise<TeamPicture> {
    await this.require(principal, access, at);
    const owner = this.ownerOf(at);
    await this.pictures.upload(owner, at.mediaId, bytes, staffId(principal));
    return this.one(owner, at.mediaId);
  }

  async update(
    principal: Principal,
    access: Access,
    at: PictureAt<At>,
    patch: TeamPictureUpdateRequest,
  ): Promise<TeamPicture> {
    const actorId = staffId(principal);
    const owner = this.ownerOf(at);
    await this.change(principal, access, at, (tx) =>
      this.pictures.change(owner, at.mediaId, patch, actorId, tx),
    );
    return this.one(owner, at.mediaId);
  }

  async remove(principal: Principal, access: Access, at: PictureAt<At>): Promise<RecordRemoved> {
    const actorId = staffId(principal);
    const owner = this.ownerOf(at);
    await this.change(principal, access, at, (tx) =>
      this.pictures.remove(owner, at.mediaId, actorId, tx),
    );
    return { id: at.mediaId };
  }

  private ownerOf({ versionId }: At): PictureOwner {
    return { ownerType: this.ownerType, ownerId: versionId };
  }

  private async one({ ownerType, ownerId }: PictureOwner, mediaId: string): Promise<TeamPicture> {
    const rows = await this.pictures.list(ownerType, [ownerId]);
    const row = rows.find(({ id }) => id === mediaId);
    if (!row) throw errors.notFound();
    return toTeamPicture(row);
  }
}
