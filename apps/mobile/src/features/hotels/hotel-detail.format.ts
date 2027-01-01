import { areaText, formatDay, type HotelDetailView, type MediaGalleryItem } from "@ampm/core";

/*
 * What the parts of the client hotel page share (CP-05), as text: a room's or venue's area in the unit the hotel
 * published (plan §6.2), the profile's verification (decision 14) and the photos grouped by the room or venue they
 * show. No fetching, no rules.
 */

/** An area as a client reads it: the hotel's own sq ft first when it published one, else m². */
export function publishedArea(sqm: number | null, sqft: number | null): string | null {
  return areaText(sqm, sqft, { publishedFirst: true });
}

/** "Details checked by AMPM on 1 Dec 2026" for the hotel's details (decision 14); null when never verified. */
export function profileVerifiedLabel(lastVerifiedAt: string | null): string | null {
  return lastVerifiedAt === null ? null : `Details checked by AMPM on ${formatDay(lastVerifiedAt)}`;
}

/** A group of the gallery: the hotel's own photos, or one room's or venue's. */
export interface PhotoGroup {
  readonly key: string;
  readonly title: string;
  readonly images: readonly MediaGalleryItem[];
}

/**
 * The gallery's images grouped by what they show: the hotel's own first, then each room category and
 * each venue with photos, in the detail's order. A photo whose row is not on the detail (retired, or
 * none) joins the hotel's own. Groups without photos are left out.
 */
export function photoGroups(hotel: HotelDetailView): PhotoGroup[] {
  const images = hotel.gallery.filter((item) => item.kind === "image");
  const rows = [...hotel.rooms, ...hotel.venues];
  const ofRow = (id: string) => images.filter((item) => item.subjectId === id);
  const own = images.filter((item) => !rows.some((row) => row.id === item.subjectId));
  const groups: PhotoGroup[] = [
    { key: "hotel", title: hotel.name, images: own },
    ...rows.map((row) => ({ key: row.id, title: row.name, images: ofRow(row.id) })),
  ];
  return groups.filter((group) => group.images.length > 0);
}
