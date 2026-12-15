import type { HotelMergeItem, HotelMergeNote } from "../../schemas/hotel-form-merge";
import { hotelVenueSetting, type HotelVenueSetting } from "../../schemas/hotel-rooms-venues";
import { hotelVenueType, type HotelVenueType } from "../../schemas/hotels";
import type { MediaPurpose, MediaSubjectType } from "../../schemas/media";
import { PHOTO_SLOT_PURPOSE } from "./merge-photo-items";
import { liveRowsOf, rowTarget, type MergeRowsOf } from "./merge-row-items";
import type { MergeInput, MergeRow } from "./merge-types";

/*
 * What a room, venue or photo decision resolves to (D-200), for the blockers and the writes alike: the
 * row "Use the hotel's" updates, a venue's type and setting, a photo's purpose and the row it shows; and
 * what blocks Apply among them.
 */

/** What blocks Apply among rows and photos, in TW-100's words. */
export const HOTEL_MERGE_ROW_BLOCKER_COPY = {
  venueType: "Choose a venue type for this new venue",
  venueSetting: "Say whether this new venue is indoor, outdoor or semi-open",
  sameRow: "Two of the hotel's rows update the same room or venue: choose another for one",
  notShowable:
    "The hotel did not allow its photos to be shown to clients (7.5): keep this one internal",
  noSubject: "Choose the room or venue this photo shows",
} as const;

const COPY = HOTEL_MERGE_ROW_BLOCKER_COPY;

const writes = (item: HotelMergeItem): boolean =>
  item.resolved === "take" || item.resolved === "create";

const isRowKind = (kind: string): kind is MediaSubjectType => kind === "room" || kind === "venue";

/** The exact match of a row item: its only candidate when matched by name. */
function exactOf(item: HotelMergeItem, liveRows: readonly MergeRow[]): MergeRow | null {
  if (item.match?.by !== "name" || item.match.ids.length !== 1) return null;
  return liveRows.find((row) => row.id === item.match?.ids[0]) ?? null;
}

/**
 * The live row a room or venue item updates when decided "Use the hotel's", or stands for when kept.
 *
 * @example
 * rowWriteTarget(item, input)?.id;
 */
export function rowWriteTarget(item: HotelMergeItem, input: MergeRowsOf): MergeRow | null {
  if (!isRowKind(item.kind)) return null;
  const liveRows = liveRowsOf(input, item.kind);
  return rowTarget(item.decision, liveRows, exactOf(item, liveRows));
}

/** A venue item's type and setting: the reviewer's, else the hotel's answer. */
export function venueChoice(item: HotelMergeItem): {
  readonly venueType: HotelVenueType | null;
  readonly setting: HotelVenueSetting | null;
} {
  const incoming =
    item.incoming !== null && typeof item.incoming === "object" && !Array.isArray(item.incoming)
      ? item.incoming
      : {};
  const type = hotelVenueType.safeParse(incoming["venueType"]);
  const setting = hotelVenueSetting.safeParse(incoming["setting"]);
  return {
    venueType: item.decision?.venueType ?? (type.success ? type.data : null),
    setting: item.decision?.setting ?? (setting.success ? setting.data : null),
  };
}

/** What a photo shows: no row, a live row, a row this merge adds, or a row it lacks. */
export type MergePhotoSubject =
  | { readonly state: "none" }
  | { readonly state: "row"; readonly type: MediaSubjectType; readonly rowId: string }
  | { readonly state: "new"; readonly type: MediaSubjectType; readonly rowKey: string }
  | { readonly state: "missing"; readonly type: MediaSubjectType };

/** A photo's purpose: the reviewer's, else its slot's. */
export function photoPurpose(item: HotelMergeItem): MediaPurpose {
  return (
    item.decision?.purpose ?? (item.slot ? PHOTO_SLOT_PURPOSE[item.slot] : undefined) ?? "other"
  );
}

/**
 * The row a photo shows: the live row the reviewer named, else wherever the row it was sent on lands
 * (the row it updates or keeps, or the row this merge adds).
 *
 * @example
 * photoSubject(item, plan.items, input); // { state: "new", type: "room", rowKey: "room:…" }
 */
export function photoSubject(
  item: HotelMergeItem,
  items: readonly HotelMergeItem[],
  input: MergeRowsOf,
): MergePhotoSubject {
  const type = photoPurpose(item);
  if (!isRowKind(type)) return { state: "none" };
  const liveRows = liveRowsOf(input, type);
  const named = item.decision?.subjectId;
  if (named) {
    const row = liveRows.find((entry) => entry.id === named);
    return row ? { state: "row", type, rowId: row.id } : { state: "missing", type };
  }
  const sent = items.find((entry) => entry.key === item.rowKey && entry.kind === type);
  if (sent === undefined) return { state: "missing", type };
  if (sent.resolved === "create") return { state: "new", type, rowKey: sent.key };
  const target = sent.resolved === "take" ? rowWriteTarget(sent, input) : exactOf(sent, liveRows);
  return target ? { state: "row", type, rowId: target.id } : { state: "missing", type };
}

function note(code: string, message: string, itemKey: string | null): HotelMergeNote {
  return { code, message, itemKey };
}

function venueBlockers(item: HotelMergeItem): HotelMergeNote[] {
  if (item.kind !== "venue" || item.resolved !== "create") return [];
  const { venueType, setting } = venueChoice(item);
  return [
    ...(venueType === null ? [note("venue_type", COPY.venueType, item.key)] : []),
    ...(setting === null ? [note("venue_setting", COPY.venueSetting, item.key)] : []),
  ];
}

function sameRowBlockers(items: readonly HotelMergeItem[], input: MergeInput): HotelMergeNote[] {
  const seen = new Set<string>();
  return items.flatMap((item) => {
    if (!isRowKind(item.kind) || item.resolved !== "take") return [];
    const id = rowWriteTarget(item, input)?.id;
    if (id === undefined) return [];
    if (!seen.has(id)) return (seen.add(id), []);
    return [note("same_row", COPY.sameRow, item.key)];
  });
}

function photoBlockers(item: HotelMergeItem, items: readonly HotelMergeItem[], input: MergeInput) {
  if (item.kind !== "photo" || item.resolved !== "adopt") return [];
  return [
    ...(item.decision?.showToClients === true && !item.isShowable
      ? [note("not_showable", COPY.notShowable, item.key)]
      : []),
    ...(photoSubject(item, items, input).state === "missing"
      ? [note("no_subject", COPY.noSubject, item.key)]
      : []),
  ];
}

/**
 * What blocks Apply among rows and photos: a new venue's type or setting, two rows updating one, a photo
 * shown against the hotel's No, or a room or venue photo with no row.
 *
 * @example
 * rowBlockers(items, input).map((blocker) => blocker.code); // ["venue_type"]
 */
export function rowBlockers(items: readonly HotelMergeItem[], input: MergeInput): HotelMergeNote[] {
  return [
    ...items.flatMap(venueBlockers),
    ...sameRowBlockers(items.filter(writes), input),
    ...items.flatMap((item) => photoBlockers(item, items, input)),
  ];
}
