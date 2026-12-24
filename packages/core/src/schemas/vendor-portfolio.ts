import { z } from "zod";

import { cursorQuery, isoDateTime, page, uuid } from "./common";
import {
  mediaAssetCreateRequest,
  mediaGalleryItem,
  mediaKind,
  mediaRightsStatus,
  mediaScanStatus,
  mediaVideoItem,
  mediaVisibility,
} from "./media";

/*
 * Pictures and film of a vendor's work, and what a family is shown of the vendor (TW-61, D-329). They are
 * `media_assets` with `owner_type = vendor`, under the rule that holds for every picture: nobody outside the team
 * sees one until AMPM may use it (GP-20).
 */

/** Who may see a vendor's picture. There is no vendor on AMPM's website, so never everyone. */
export const vendorMediaVisibility = mediaVisibility.exclude(["public"]);
export type VendorMediaVisibility = z.infer<typeof vendorMediaVisibility>;

/** One picture or video of a vendor's work, as the team keeps it. */
export const vendorMediaItem = z
  .object({
    id: uuid,
    kind: mediaKind,
    caption: z.string().nullable(),
    scanStatus: mediaScanStatus,
    visibility: vendorMediaVisibility,
    rightsStatus: mediaRightsStatus,
    /** A 15-minute link; null for a video, and until a picture has been checked. */
    thumbnailUrl: z.string().nullable(),
    createdAt: isoDateTime,
  })
  .strict();
export type VendorMediaItem = z.infer<typeof vendorMediaItem>;

export const vendorMediaPage = page(vendorMediaItem);
export type VendorMediaPage = z.infer<typeof vendorMediaPage>;

export const vendorMediaQuery = cursorQuery.extend({ cursor: uuid.optional() });
export type VendorMediaQuery = z.infer<typeof vendorMediaQuery>;

/** Write down a picture or a video of their work; its bytes are sent after it. Whose it is comes from the address. */
export const vendorMediaCreateRequest = z
  .object({
    kind: mediaKind,
    mimeType: mediaAssetCreateRequest.shape.mimeType,
    sizeBytes: mediaAssetCreateRequest.shape.sizeBytes,
    caption: mediaAssetCreateRequest.shape.caption,
    visibility: vendorMediaVisibility.default("internal"),
    rightsStatus: mediaRightsStatus.default("consent_required"),
  })
  .strict();
export type VendorMediaCreateRequest = z.infer<typeof vendorMediaCreateRequest>;
/** The same as a form sends it: who sees it and whether AMPM may use it can be left to the server. */
export type VendorMediaCreateInput = z.input<typeof vendorMediaCreateRequest>;

/** Change its caption, who sees it, or whether AMPM may use it. Only the fields sent change. */
export const vendorMediaUpdateRequest = z
  .object({
    caption: mediaAssetCreateRequest.shape.caption,
    visibility: vendorMediaVisibility,
    rightsStatus: mediaRightsStatus,
  })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type VendorMediaUpdateRequest = z.infer<typeof vendorMediaUpdateRequest>;

/**
 * A vendor as a wedding's family is shown it (AC-08.5): the name, what they do, where, AMPM's words and the
 * pictures cleared for clients. Never a contact, a rating, a note, a status, a rate or a paper. The team's "see
 * what families see" is this same model.
 */
export const vendorClientView = z
  .object({
    id: uuid,
    name: z.string(),
    /** What they do first, then the rest. */
    categories: z.array(z.string()).min(1),
    baseCity: z.string().nullable(),
    serviceArea: z.string().nullable(),
    description: z.string().nullable(),
    gallery: z.array(mediaGalleryItem),
    videos: z.array(mediaVideoItem),
  })
  .strict();
export type VendorClientView = z.infer<typeof vendorClientView>;
