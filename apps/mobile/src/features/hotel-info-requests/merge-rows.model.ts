import {
  hotelVenueSetting,
  hotelVenueType,
  mediaPurpose,
  PHOTO_SLOT_PURPOSE,
  type HotelMergeDecision,
  type HotelMergeDecisionEntry,
  type HotelMergeItem,
  type HotelMergePreview,
  type HotelReviewDraft,
  type HotelVenueSetting,
  type HotelVenueType,
  type MediaPurpose,
} from "@ampm/core";

/*
 * The merge review's rooms, venues and photos (D-200; plan §4.6 Rows, TW-100), pure: which live row "Use
 * the hotel's" updates, a venue's type and setting, a photo's purpose, row and whether clients see it,
 * and the description or caption a reviewer writes. A choice keeps the item's decision and its other
 * choices; the server answers the plan again with each one.
 */

/** The choices beside a row or photo item's decision. */
export type RowChoice = Partial<
  Pick<
    HotelMergeDecisionEntry,
    "rowId" | "venueType" | "setting" | "purpose" | "subjectId" | "showToClients" | "value"
  >
>;

/** A live row of the hotel the reviewer may pick. */
export interface RowOption {
  readonly value: string;
  readonly label: string;
}

/** Whether an item is a room or a venue. */
export function isRowItem(
  item: HotelMergeItem,
): item is HotelMergeItem & { kind: "room" | "venue" } {
  return item.kind === "room" || item.kind === "venue";
}

/** A field of an item's hotel value, when it is an object. */
function incomingField(item: HotelMergeItem, field: string): unknown {
  const value = item.incoming;
  if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
  return Object.entries(value).find(([key]) => key === field)?.[1];
}

/**
 * A room's or venue's name as the hotel gave it.
 *
 * @example
 * rowItemName(item); // "Sunset Lawn"
 */
export function rowItemName(item: HotelMergeItem): string {
  const name = incomingField(item, "name");
  return typeof name === "string" ? name : "";
}

/**
 * The hotel's live rows a room or venue item may update, its matches first.
 *
 * @example
 * rowOptions(item, preview.rows); // [{ value: roomId, label: "Deluxe Room" }, …]
 */
export function rowOptions(item: HotelMergeItem, rows: HotelMergePreview["rows"]): RowOption[] {
  if (!isRowItem(item)) return [];
  const live = item.kind === "room" ? rows.rooms : rows.venues;
  const matched = new Set(item.match?.ids ?? []);
  const ordered = [
    ...live.filter((row) => matched.has(row.id)),
    ...live.filter((row) => !matched.has(row.id)),
  ];
  return ordered.map((row) => ({ value: row.id, label: row.name }));
}

/** The row "Use the hotel's" updates: the reviewer's pick, else the one exact match; null for none. */
export function chosenRow(item: HotelMergeItem): string | null {
  if (item.decision?.rowId) return item.decision.rowId;
  const ids = item.match?.by === "name" ? item.match.ids : [];
  return ids.length === 1 ? (ids[0] ?? null) : null;
}

/**
 * The choices a decision starts with: "Use the hotel's" on a row with no exact match names its closest
 * row, since the server takes it only with one.
 */
export function decisionChoice(
  item: HotelMergeItem,
  decision: HotelMergeDecision,
  rows: HotelMergePreview["rows"],
): RowChoice {
  if (!isRowItem(item) || decision !== "take" || chosenRow(item) !== null) return {};
  const first = rowOptions(item, rows)[0];
  return first ? { rowId: first.value } : {};
}

/**
 * The draft with a row or photo item's choice changed, its decision and other choices kept. An item
 * with no decision yet takes the one it resolves to, or its suggestion.
 *
 * @example
 * withRowChoice(draft, item, { venueType: "lawn" });
 */
export function withRowChoice(
  draft: HotelReviewDraft,
  item: HotelMergeItem,
  choice: RowChoice,
): HotelReviewDraft {
  const previous = draft.decisions[item.key];
  const decision = previous?.decision ?? item.resolved ?? item.suggested;
  if (decision === null) return draft;
  const entry: HotelMergeDecisionEntry = {
    ...previous,
    decision,
    valueHash: item.valueHash,
    ...choice,
  };
  return { ...draft, decisions: { ...draft.decisions, [item.key]: entry } };
}

/** A venue item's type and setting: the reviewer's, else the hotel's answer. */
export function venueChoiceOf(item: HotelMergeItem): {
  readonly venueType: HotelVenueType | null;
  readonly setting: HotelVenueSetting | null;
} {
  const type = hotelVenueType.safeParse(incomingField(item, "venueType"));
  const setting = hotelVenueSetting.safeParse(incomingField(item, "setting"));
  return {
    venueType: item.decision?.venueType ?? (type.success ? type.data : null),
    setting: item.decision?.setting ?? (setting.success ? setting.data : null),
  };
}

/** A photo item's purpose: the reviewer's, else its slot's. */
export function photoPurposeOf(item: HotelMergeItem): MediaPurpose {
  const fromSlot = item.slot ? PHOTO_SLOT_PURPOSE[item.slot] : undefined;
  return item.decision?.purpose ?? fromSlot ?? "other";
}

/** The value a photo's row picker shows for "the row it was sent on". */
export const SENT_ROW = "sent";

/**
 * The rows a photo of its purpose may show: the row it was sent on (wherever that lands), then the hotel's
 * live rows of that kind; none for a purpose with no row.
 */
export function photoRowOptions(
  item: HotelMergeItem,
  rows: HotelMergePreview["rows"],
  sentLabel: string,
): RowOption[] {
  const purpose = photoPurposeOf(item);
  if (purpose !== "room" && purpose !== "venue") return [];
  const live = purpose === "room" ? rows.rooms : rows.venues;
  const sent = item.rowKey?.startsWith(`${purpose}:`)
    ? [{ value: SENT_ROW, label: sentLabel }]
    : [];
  return [...sent, ...live.map((row) => ({ value: row.id, label: row.name }))];
}

/** The photo row picker's value: the reviewer's live row, else the row it was sent on, else none. */
export function photoRowValue(item: HotelMergeItem): string | null {
  if (item.decision?.subjectId) return item.decision.subjectId;
  return item.rowKey?.startsWith(`${photoPurposeOf(item)}:`) ? SENT_ROW : null;
}

/** A photo's purpose as a choice: a new purpose drops a row picked for the old one. */
export function purposeChoice(value: string): RowChoice {
  const parsed = mediaPurpose.safeParse(value);
  return parsed.success ? { purpose: parsed.data, subjectId: null } : {};
}

/** A photo's row as a choice: the row it was sent on is no row named. */
export function photoRowChoice(value: string): RowChoice {
  return { subjectId: value === SENT_ROW ? null : value };
}

/**
 * The text a row's description or a photo's caption edit starts from: the reviewer's, else the hotel's.
 *
 * @example
 * itemTextStart(photo); // "Lobby at dusk"
 */
export function itemTextStart(item: HotelMergeItem): string {
  if (typeof item.decision?.value === "string") return item.decision.value;
  const text = incomingField(item, item.kind === "photo" ? "caption" : "description");
  return typeof text === "string" ? text : "";
}

/** Whether an item's decision writes something: a row added or updated, a photo adopted. */
export function isWritten(item: HotelMergeItem): boolean {
  return item.resolved === "create" || item.resolved === "take" || item.resolved === "adopt";
}
