import { z } from "zod";

import { uuid } from "./common";
import { mediaAssetCreateRequest, mediaRightsStatus, mediaScanStatus } from "./media";

/*
 * The pictures of a record a family is shown whole or not at all: a version of a design (D-336) or of an invitation
 * (D-338). Who sees one follows its version, so nothing here says so.
 */

/** The most pictures one version has. */
export const MAX_VERSION_PICTURES = 12;

/** One picture of a version, as the team keeps it. */
export const teamPicture = z
  .object({
    id: uuid,
    caption: z.string().nullable(),
    scanStatus: mediaScanStatus,
    rightsStatus: mediaRightsStatus,
    /** 15-minute links; null until the picture has arrived and been checked. */
    thumbnailUrl: z.string().nullable(),
    webUrl: z.string().nullable(),
  })
  .strict();
export type TeamPicture = z.infer<typeof teamPicture>;

/** The first picture of a version, as 15-minute links: in small for a card, and larger. */
export const teamCover = z
  .object({ thumbnailUrl: z.string().nullable(), webUrl: z.string().nullable() })
  .strict();

/** One picture of a version as its family sees it, behind 15-minute links. */
export const shownPicture = z
  .object({
    id: uuid,
    caption: z.string().nullable(),
    thumbnailUrl: z.string(),
    webUrl: z.string(),
  })
  .strict();
export type ShownPicture = z.infer<typeof shownPicture>;

/** Write down a picture of a draft; its bytes are sent after it. AMPM's own work unless it says otherwise. */
export const teamPictureCreateRequest = z
  .object({
    mimeType: mediaAssetCreateRequest.shape.mimeType,
    sizeBytes: mediaAssetCreateRequest.shape.sizeBytes,
    caption: mediaAssetCreateRequest.shape.caption,
    rightsStatus: mediaRightsStatus.default("owned"),
  })
  .strict();
export type TeamPictureCreateRequest = z.infer<typeof teamPictureCreateRequest>;
export type TeamPictureCreateInput = z.input<typeof teamPictureCreateRequest>;

/** Change a picture's caption, or whether AMPM may use it. Only the fields sent change. */
export const teamPictureUpdateRequest = z
  .object({ caption: mediaAssetCreateRequest.shape.caption, rightsStatus: mediaRightsStatus })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type TeamPictureUpdateRequest = z.infer<typeof teamPictureUpdateRequest>;

/** The answer to a delete: the record, the version or the picture that is gone. */
export const recordRemoved = z.object({ id: uuid }).strict();
export type RecordRemoved = z.infer<typeof recordRemoved>;
