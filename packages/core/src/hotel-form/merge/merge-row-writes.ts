import type { HotelMergeItem } from "../../schemas/hotel-form-merge";
import type { MediaPurpose, MediaSubjectType } from "../../schemas/media";
import { storedValueOf } from "./merge-row-items";
import { photoPurpose, photoSubject, rowWriteTarget, venueChoice } from "./merge-row-resolve";
import { changedColumns, ROW_DESCRIPTION, type MergeRowValue } from "./merge-row-values";
import type { MergeInput } from "./merge-types";

/*
 * What a merge writes for rooms, venues and photos (D-200; plan §4.6 Apply 4 and 5): each row to add, or
 * to update with what changes (only while it is as the review saw it), and each photo to adopt with its
 * purpose, row and rights, or to decline. The hotel's notes and captions are never written: a row's
 * description and a photo's caption come from the reviewer's own text (the decision's value).
 */

/** What the row and photo writes read: the hotel's live rows and the revision's files. */
export type MergeRowSource = Pick<MergeInput, "rooms" | "venues" | "files">;

/** A room or venue to add, or to update. */
export interface MergeRowWrite {
  readonly itemKey: string;
  readonly kind: MediaSubjectType;
  readonly decision: "create" | "take";
  /** The live row updated; null for a row this merge adds. */
  readonly rowId: string | null;
  /** The row's seen token: the update runs only while the row's `updated_at` is this. */
  readonly updatedAt: string | null;
  readonly before: MergeRowValue | null;
  /** The columns written: every given one for a new row; only those that change on an update. */
  readonly values: MergeRowValue;
}

/** The row a photo is filed under: a live row, or the row this merge adds for an item. */
export interface MergePhotoRow {
  readonly type: MediaSubjectType;
  readonly rowId: string | null;
  readonly rowKey: string | null;
}

/** A photo to adopt onto the hotel, or to decline. */
export interface MergePhotoWrite {
  readonly itemKey: string;
  readonly fileId: string;
  readonly mediaId: string;
  readonly isAdopted: boolean;
  readonly purpose: MediaPurpose;
  readonly subject: MergePhotoRow | null;
  /** Visibility client and rights licensed; else internal and `consent_required`. */
  readonly showToClients: boolean;
  /** The reviewer's caption; null leaves the photo without one. */
  readonly caption: string | null;
}

/**
 * The hotel's values as a row write sets them: its notes out, the reviewer's text and choices in.
 *
 * @example
 * rowWrittenValues(item)["description"]; // the reviewer's words, never the hotel's
 */
export function rowWrittenValues(item: HotelMergeItem): MergeRowValue {
  const incoming =
    item.incoming !== null && typeof item.incoming === "object" && !Array.isArray(item.incoming)
      ? { ...item.incoming }
      : {};
  delete incoming[ROW_DESCRIPTION];
  const text = item.decision?.value;
  const description = typeof text === "string" ? { [ROW_DESCRIPTION]: text } : {};
  if (item.kind !== "venue") return { ...incoming, ...description };
  const { venueType, setting } = venueChoice(item);
  return {
    ...incoming,
    ...(venueType === null ? {} : { venueType }),
    ...(setting === null ? {} : { setting }),
    ...description,
  };
}

function rowWrite(item: HotelMergeItem, input: MergeRowSource): MergeRowWrite | null {
  const { kind, resolved } = item;
  if ((kind !== "room" && kind !== "venue") || (resolved !== "take" && resolved !== "create")) {
    return null;
  }
  const values = rowWrittenValues(item);
  const base = { itemKey: item.key, kind, decision: resolved };
  if (resolved === "create") return { ...base, rowId: null, updatedAt: null, before: null, values };
  const target = rowWriteTarget(item, input);
  if (target === null) return null;
  const before = storedValueOf(target, kind);
  const changed = changedColumns(values, before);
  if (changed.length === 0) return null;
  return {
    ...base,
    rowId: target.id,
    updatedAt: target.updatedAt,
    before,
    values: Object.fromEntries(
      Object.entries(values).filter(([column]) => changed.includes(column)),
    ),
  };
}

function photoWrite(
  item: HotelMergeItem,
  items: readonly HotelMergeItem[],
  input: MergeRowSource,
): MergePhotoWrite | null {
  if (item.kind !== "photo" || (item.resolved !== "adopt" && item.resolved !== "decline")) {
    return null;
  }
  const fileId = item.key.slice("photo:".length);
  const mediaId = input.files.find((file) => file.id === fileId)?.mediaId ?? null;
  if (mediaId === null) return null;
  const subject = photoSubject(item, items, input);
  const text = item.decision?.value;
  return {
    itemKey: item.key,
    fileId,
    mediaId,
    isAdopted: item.resolved === "adopt",
    purpose: photoPurpose(item),
    subject:
      subject.state === "row"
        ? { type: subject.type, rowId: subject.rowId, rowKey: null }
        : subject.state === "new"
          ? { type: subject.type, rowId: null, rowKey: subject.rowKey }
          : null,
    showToClients: item.decision?.showToClients === true && item.isShowable,
    caption: typeof text === "string" ? text : null,
  };
}

/**
 * The room, venue and photo writes of a plan's items.
 *
 * @example
 * const { rows, photos } = rowWrites(plan.items, input);
 */
export function rowWrites(
  items: readonly HotelMergeItem[],
  input: MergeRowSource,
): { rows: MergeRowWrite[]; photos: MergePhotoWrite[] } {
  return {
    rows: items.flatMap((item) => {
      const write = rowWrite(item, input);
      return write === null ? [] : [write];
    }),
    photos: items.flatMap((item) => {
      const write = photoWrite(item, items, input);
      return write === null ? [] : [write];
    }),
  };
}
