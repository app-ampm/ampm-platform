import type {
  MediaAssetView,
  MediaGalleryItem,
  MediaVideoItem,
  VendorClientView,
  VendorMediaItem,
} from "@ampm/core";

import type { VendorProfileRow } from "./vendors.repository.js";

/*
 * A vendor's pictures as the team keeps them, and the vendor as a family is shown it (D-329). The return types
 * are the strict models of @ampm/core, and each field is named here, so nothing of the row goes along unseen.
 */

export function toVendorMediaItem(
  { id, kind, caption, scanStatus, visibility, rightsStatus, createdAt }: MediaAssetView,
  thumbnailUrl: string | null,
): VendorMediaItem {
  return {
    id,
    kind,
    caption,
    scanStatus,
    // No route writes "public" for a vendor. Were a row to say it, clients are as far as it goes.
    visibility: visibility === "public" ? "client" : visibility,
    rightsStatus,
    thumbnailUrl,
    createdAt,
  };
}

export function toVendorClientView(
  row: VendorProfileRow,
  gallery: readonly MediaGalleryItem[],
  videos: readonly MediaVideoItem[],
): VendorClientView {
  const { id, name, primaryCategory, otherCategories, baseCity, serviceArea } = row;
  return {
    id,
    name,
    categories: [primaryCategory.name, ...otherCategories.map(({ category }) => category.name)],
    baseCity,
    serviceArea,
    description: row.descriptionClient,
    gallery: [...gallery],
    videos: [...videos],
  };
}
