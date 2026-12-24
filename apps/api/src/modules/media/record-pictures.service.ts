import { randomUUID } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  type MediaAssetCreateRequest,
  type MediaOwnerType,
  type MediaRightsStatus,
  type MediaScanStatus,
} from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../../storage/storage.types.js";
import {
  PUBLISHABLE_RIGHTS,
  SHOWN_IMAGE_KINDS,
  visibilitiesFor,
  type MediaAudience,
} from "./media-content.js";
import { MediaUploadService } from "./media-upload.service.js";
import { MediaRepository, type MediaAssetRow } from "./media.repository.js";
import {
  RecordPicturesRepository,
  type PictureOwner,
  type RecordPictureRow,
} from "./record-pictures.repository.js";

/** The lifetime of a signed link (security.md: 15 minutes). */
const LINK_TTL_SECONDS = 900;

/** One picture of a record, as the team keeps it. */
export interface RecordPicture {
  readonly id: string;
  readonly ownerId: string;
  readonly caption: string | null;
  readonly scanStatus: MediaScanStatus;
  readonly rightsStatus: MediaRightsStatus;
  readonly thumbnailUrl: string | null;
  readonly webUrl: string | null;
}

/** The picture that stands for a record in a list: in small for a card, and larger for one that is shown at its size. */
export type RecordCover = Pick<RecordPicture, "thumbnailUrl" | "webUrl">;

/** One picture of a record as the family sees it. */
export interface ShownRecordPicture {
  readonly id: string;
  readonly ownerId: string;
  readonly caption: string | null;
  readonly thumbnailUrl: string;
  readonly webUrl: string;
}

/** What is written down of a picture before its bytes come. */
export type NewPicture = Pick<
  MediaAssetCreateRequest,
  "mimeType" | "sizeBytes" | "caption" | "rightsStatus"
>;

/** What a record needs before it is shown: a version of a design is its pictures, an invitation has words besides. */
export interface ShowRule {
  readonly mayHaveNone: boolean;
}

/** What the team may change of one. */
export interface PicturePatch {
  readonly caption?: string | null | undefined;
  readonly rightsStatus?: MediaRightsStatus | undefined;
}

type PictureKeys = Pick<RecordPictureRow, "thumbnailKey" | "webKey">;
const NOT_THERE: PictureKeys = { thumbnailKey: null, webKey: null };

type Tx = Prisma.TransactionClient;

/**
 * The pictures of a record that is shown to a family whole, or not at all: a version of a design (D-336) or of an
 * invitation (D-338). Who sees one follows the record and is never chosen for a picture; a picture that has arrived is
 * never replaced. The module that owns the record decides who may do what, holds the record while it changes, and
 * passes the transaction it does so in.
 */
@Injectable()
export class RecordPictures {
  constructor(
    private readonly pictures: RecordPicturesRepository,
    private readonly media: MediaRepository,
    private readonly uploads: MediaUploadService,
    private readonly audit: AuditService,
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
  ) {}

  /** The pictures of these records, each in its order, with links for the team that last 15 minutes. */
  async list(ownerType: MediaOwnerType, ownerIds: readonly string[]): Promise<RecordPicture[]> {
    if (ownerIds.length === 0) return [];
    return (await this.pictures.list(ownerType, ownerIds)).map((row) => this.view(row));
  }

  /** The first picture of each of these records, for a list the team reads. */
  async covers(
    ownerType: MediaOwnerType,
    ownerIds: readonly string[],
  ): Promise<ReadonlyMap<string, RecordCover>> {
    const rows = await this.pictures.firsts(ownerType, ownerIds);
    return new Map(rows.map(({ ownerId, ...keys }) => [ownerId, this.links(keys)] as const));
  }

  /**
   * The pictures of these records that a family, or a demo prospect, may see (AC-24.4), each record's in its order;
   * with `isFirst`, only the first of each. The caller has shown that they may read the records.
   */
  async shown(
    ownerType: MediaOwnerType,
    ownerIds: readonly string[],
    audience: MediaAudience,
    { isFirst = false } = {},
  ): Promise<ShownRecordPicture[]> {
    const levels = visibilitiesFor(audience);
    const rows = await this.pictures.shown(ownerType, ownerIds, levels, isFirst);
    return rows.flatMap(({ thumbnailKey, webKey, ...row }) => {
      const thumbnailUrl = this.sign(thumbnailKey);
      const webUrl = this.sign(webKey);
      return thumbnailUrl === null || webUrl === null ? [] : [{ ...row, thumbnailUrl, webUrl }];
    });
  }

  /** Writes a picture down, as the record's last; 409 when it has `most` already. */
  async add(
    owner: PictureOwner,
    picture: NewPicture,
    most: number,
    actorId: string,
    tx: Tx,
  ): Promise<string> {
    const { count, next } = await this.pictures.tally(owner, tx);
    if (count >= most) throw errors.conflict(`${most} pictures at most`);
    const asset = { ...owner, ...picture, kind: "image", visibility: "internal" } as const;
    const key = `${owner.ownerType}/${owner.ownerId}/${randomUUID()}`;
    const row = await this.media.create({ ...asset, sortOrder: next }, key, actorId, tx);
    const after = { ...owner, rightsStatus: row.rightsStatus };
    await this.record({ action: "create", entityId: row.id, after }, tx);
    return row.id;
  }

  /** Keeps a picture's bytes, once they are found to be one and are scanned. The first ones it gets are its last. */
  async upload(owner: PictureOwner, id: string, bytes: Buffer, actorId: string): Promise<void> {
    const asset = await this.require(owner, id);
    await this.uploads.apply(id, asset, bytes, actorId, { isOnce: true, kinds: SHOWN_IMAGE_KINDS });
  }

  async change(
    owner: PictureOwner,
    id: string,
    patch: PicturePatch,
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    const { caption, rightsStatus } = await this.require(owner, id);
    await this.media.update(id, patch, actorId, tx);
    const before = { caption, rightsStatus };
    await this.record(
      { action: "update", entityId: id, before, after: { ...before, ...patch } },
      tx,
    );
  }

  async remove(owner: PictureOwner, id: string, actorId: string, tx: Tx): Promise<void> {
    const { rightsStatus } = await this.require(owner, id);
    await this.media.softDelete(id, actorId, tx);
    const before = { ...owner, rightsStatus };
    await this.record({ action: "delete", entityId: id, before, after: { deleted: true } }, tx);
  }

  /**
   * Begins a record with the pictures of another: those that arrived, in their order, with their captions and with who
   * may use them. The files are the same ones, which nothing replaces or removes once they arrived; from here on each
   * record keeps its own list. Answers how many came over, for the record's own audit event.
   */
  copy(from: PictureOwner, to: PictureOwner, actorId: string, tx: Tx): Promise<number> {
    return this.pictures.copy(from, to, actorId, tx);
  }

  /** Takes them away with a record that is deleted; the record's own audit event says so. */
  removeAll(owner: PictureOwner, actorId: string, tx: Tx): Promise<void> {
    return this.pictures.removeAll(owner, actorId, tx);
  }

  /**
   * Shows them all to the family, with the record; answers which they are, for its audit event. Refuses (409) a
   * record with none, unless it may have none, or with one that has not arrived or that AMPM may not use yet (GP-20).
   */
  async show(
    owner: PictureOwner,
    actorId: string,
    tx: Tx,
    { mayHaveNone }: ShowRule = { mayHaveNone: false },
  ): Promise<string[]> {
    const rows = await this.pictures.list(owner.ownerType, [owner.ownerId], tx);
    if (rows.length === 0 && !mayHaveNone) throw errors.conflict("Add at least one picture first");
    if (!rows.every(isReady)) {
      throw errors.conflict("A picture is still on its way, or couldn’t be used. Remove it first.");
    }
    if (!rows.every(({ rightsStatus }) => PUBLISHABLE_RIGHTS.has(rightsStatus))) {
      throw errors.conflict("Say that AMPM may use each picture first");
    }
    await this.pictures.show(owner, "client", actorId, tx);
    return rows.map(({ id }) => id);
  }

  /** Takes them back from the family, with the record. */
  hide(owner: PictureOwner, actorId: string, tx: Tx): Promise<void> {
    return this.pictures.show(owner, "internal", actorId, tx);
  }

  private async require(owner: PictureOwner, id: string): Promise<MediaAssetRow> {
    const row = await this.media.find(id, owner);
    if (!row) throw errors.notFound();
    return row;
  }

  private view({ thumbnailKey, webKey, ...row }: RecordPictureRow): RecordPicture {
    const isThere = row.scanStatus === "clean";
    return { ...row, ...this.links(isThere ? { thumbnailKey, webKey } : NOT_THERE) };
  }

  private links({ thumbnailKey, webKey }: PictureKeys): RecordCover {
    return { thumbnailUrl: this.sign(thumbnailKey), webUrl: this.sign(webKey) };
  }

  private sign(key: string | null): string | null {
    return key === null ? null : this.storage.signDownloadUrl(key, LINK_TTL_SECONDS).url;
  }

  private async record(
    event: {
      readonly action: "create" | "update" | "delete";
      readonly entityId: string;
      readonly before?: Record<string, unknown>;
      readonly after: Record<string, unknown>;
    },
    tx: Tx,
  ): Promise<void> {
    await this.audit.record({ entityType: "media_asset", maskImages: false, ...event }, tx);
  }
}

const isReady = ({ scanStatus, thumbnailKey, webKey }: RecordPictureRow): boolean =>
  scanStatus === "clean" && thumbnailKey !== null && webKey !== null;
