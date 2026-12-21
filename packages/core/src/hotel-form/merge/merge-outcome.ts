import type { HotelMergeItem } from "../../schemas/hotel-form-merge";
import { HOTEL_MERGE_FIELDS } from "./merge-fields";
import { ROW_DESCRIPTION } from "./merge-row-values";
import { rowWrittenValues } from "./merge-row-writes";

/*
 * What a review item leaves on the hotel once it is saved, which is what the reviewer is warned about
 * (merge-warnings.ts): the hotel's value while nothing is decided, since that is what is being weighed; the
 * reviewer's own once they write one; and AMPM's own where it is kept.
 */

/** Columns as the review compares them, by name. */
export type MergeColumns = Readonly<Record<string, unknown>>;

/**
 * Whether saving may change the hotel here: the item is still to be decided, or its decision writes. A
 * value kept, declined or the same on both sides leaves the hotel as it is, so it is not warned about.
 *
 * @example
 * isOpenItem({ ...item, resolved: "keep" }); // false
 */
export function isOpenItem(item: HotelMergeItem): boolean {
  return !item.isSame && item.resolved !== "keep" && item.resolved !== "decline";
}

/** A field item's value once saved: the reviewer's edit, AMPM's kept value, else the hotel's. */
export function savedField(item: HotelMergeItem): unknown {
  if (!isOpenItem(item)) return item.current;
  return item.resolved === "edit" ? item.decision?.value : item.incoming;
}

const columnsOf = (value: unknown): MergeColumns =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};

/**
 * A room's or venue's columns once saved: the live row's, under what the merge writes over them. Null for
 * a row the hotel sent that is not added.
 *
 * @example
 * savedRow(item)?.["roomCount"]; // the hotel's count, or AMPM's where the hotel gave none
 */
export function savedRow(item: HotelMergeItem): MergeColumns | null {
  if (!isOpenItem(item)) return item.current === null ? null : columnsOf(item.current);
  return { ...columnsOf(item.current), ...rowWrittenValues(item) };
}

/** Every text inside a value: itself, or those of its entries. */
function textsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value === null || typeof value !== "object") return [];
  return Object.values(value).flatMap(textsIn);
}

/** The hotel's own links: what they hold is an address by design, not contact details in a text. */
const LINK_FIELDS = new Set(
  HOTEL_MERGE_FIELDS.filter((rule) => rule.kind === "url").map((rule) => rule.field),
);

/** What the hotel wrote for a reviewer to put into their own words, while nothing is decided. */
function undecidedNotes(item: HotelMergeItem): string[] {
  if (item.resolved !== null) return [];
  const column = item.kind === "photo" ? "caption" : ROW_DESCRIPTION;
  return textsIn(columnsOf(item.incoming)[column]);
}

/**
 * The texts an item puts before clients once saved, with the hotel's notes or caption while it is still to
 * be decided; none for a link, a contact, a document or anything internal.
 *
 * @example
 * clientTexts(venueItem); // ["Lake Lawn", "600 to 700 seated", "Our own description"]
 */
export function clientTexts(item: HotelMergeItem): string[] {
  if (!isOpenItem(item)) return [];
  if (item.kind === "field") {
    const isRead = item.audience === "client" && !LINK_FIELDS.has(item.field ?? "");
    return isRead ? textsIn(savedField(item)) : [];
  }
  if (item.kind === "photo") return [...undecidedNotes(item), ...textsIn(item.decision?.value)];
  if (item.kind === "room" || item.kind === "venue") {
    return [...undecidedNotes(item), ...textsIn(rowWrittenValues(item))];
  }
  return [];
}
