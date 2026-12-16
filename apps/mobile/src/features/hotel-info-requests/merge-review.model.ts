import {
  HOTEL_FORM_FILE_SLOT_NAMES,
  hotelMergeFieldLabel,
  type HotelMergeDecision,
  type HotelMergeDecisionEntry,
  type HotelMergeEditValue,
  type HotelMergeItem,
  type HotelMergeNewHotel,
  type HotelMergeVerifyGroup,
  type HotelReviewDraft,
} from "@ampm/core";

import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { isRowItem, itemTextStart, rowItemName } from "./merge-rows.model";

/*
 * The merge review's model (D-198; plan §4.6, TW-100), pure: the items grouped as the screen shows them,
 * each side of an item as text, the value Apply would write, and every change to the review draft (a
 * decision, the one primary contact, the bulk "Use the hotel's", a verified group, the override reason,
 * the new hotel's place). The screen saves each new draft at once; the server answers the plan again.
 */

const COPY = MERGE_REVIEW_COPY;

/** One group of the review: the fields of a section, the contacts, or the files. */
export interface MergeItemGroup {
  readonly key: string;
  readonly heading: string;
  readonly items: readonly HotelMergeItem[];
}

/** The order the groups show in: the form's sections, then contacts, then files. */
const GROUP_ORDER = [
  "property",
  "rooms",
  "venues",
  "booking_terms",
  "food_beverage",
  "contact",
  "fact_sheet_media",
  "photos",
] as const;
type GroupKey = (typeof GROUP_ORDER)[number];

function groupOf(item: HotelMergeItem): GroupKey {
  if (item.kind === "contact") return "contact";
  if (item.kind === "file") return "fact_sheet_media";
  if (item.kind === "photo") return "photos";
  if (item.kind === "room") return "rooms";
  if (item.kind === "venue") return "venues";
  return item.section === "contact" ? "property" : item.section;
}

/**
 * The review's items in the screen's groups, empty groups left out.
 *
 * @example
 * mergeItemGroups(preview.items); // [{ key: "property", heading: "Property", items }, …]
 */
export function mergeItemGroups(items: readonly HotelMergeItem[]): MergeItemGroup[] {
  return GROUP_ORDER.map((key) => ({
    key,
    heading: COPY.sections[key],
    items: items.filter((item) => groupOf(item) === key),
  })).filter((group) => group.items.length > 0);
}

/**
 * The items "Changed only" keeps (Slice 14, D-201): all but those whose value already matches the
 * catalogue, which offer no decision and so never hold up Apply.
 *
 * @example
 * changedItems(preview.items).length; // what the reviewer has to look at
 */
export function changedItems(items: readonly HotelMergeItem[]): HotelMergeItem[] {
  return items.filter((item) => !item.isSame);
}

/** A contact item's row number in the form (`contact:2` is the third), for the confirm route. */
export function contactRowRef(item: HotelMergeItem): number {
  return Number(item.key.split(":")[1] ?? "0");
}

/** An item's name: its field's label, "Contact 2", a room's or venue's name, or its file slot's name. */
export function mergeItemTitle(item: HotelMergeItem): string {
  if (item.kind === "contact") return COPY.contactTitle(contactRowRef(item));
  if (isRowItem(item)) return rowItemName(item) || COPY.rowTitle[item.kind];
  if (item.kind === "photo") {
    const name = item.slot ? HOTEL_FORM_FILE_SLOT_NAMES[item.slot] : COPY.fileTitle;
    return `${name}: ${mergeValueText(item.incoming)}`;
  }
  if (item.kind === "file")
    return item.slot ? HOTEL_FORM_FILE_SLOT_NAMES[item.slot] : COPY.fileTitle;
  return hotelMergeFieldLabel(item.field ?? "");
}

const UNIT_TEXT: Readonly<Record<string, string>> = { sqm: "m²", sqft: "sq ft" };

function objectText(value: Readonly<Record<string, unknown>>): string {
  if ("unit" in value && "value" in value) {
    const unit = String(value["unit"]);
    return `${String(value["value"])} ${UNIT_TEXT[unit] ?? unit}`;
  }
  if ("name" in value && "sizeBytes" in value) return String(value["name"]);
  const parts = Object.values(value).filter((part) => part !== null && part !== undefined);
  return parts.length === 0 ? COPY.empty : parts.map((part) => mergeValueText(part)).join(" · ");
}

/** A room's or venue's values as one line, its name (the title) and description (edited apart) left out. */
function rowSideText(value: Readonly<Record<string, unknown>>): string {
  const parts = Object.entries(value)
    .filter(([key, part]) => key !== "name" && key !== "description" && part !== null)
    .map(([key, part]) => {
      const label = COPY.rowColumns[key] ?? key;
      const text = mergeValueText(part);
      return /(Sqm|Sqft|M)$/.test(key) ? `${text} ${label}` : `${label} ${text}`;
    });
  return parts.length === 0 ? COPY.empty : parts.join(" · ");
}

/**
 * One side of an item as text: a list joined, a yes or no, an area with its unit, a contact's details, a
 * file's name; "Not given" for nothing.
 *
 * @example
 * mergeValueText({ value: 1200, unit: "sqm" }); // "1200 m²"
 */
export function mergeValueText(value: unknown): string {
  if (value === null || value === undefined || value === "") return COPY.empty;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    return value.length === 0 ? COPY.empty : value.map((part) => mergeValueText(part)).join(", ");
  }
  if (typeof value === "object") return objectText(Object.fromEntries(Object.entries(value)));
  return COPY.empty;
}

/**
 * One side of an item as its column shows it: a room's or venue's values on one line, anything else as
 * `mergeValueText` reads it.
 *
 * @example
 * mergeSideText(roomItem, roomItem.incoming); // "Rooms 10 · Size 450 sq ft"
 */
export function mergeSideText(item: HotelMergeItem, value: unknown): string {
  if (!isRowItem(item) || value === null || typeof value !== "object" || Array.isArray(value)) {
    return mergeValueText(value);
  }
  return rowSideText(Object.fromEntries(Object.entries(value)));
}

/** What Apply would write for an item: undecided, nothing (declined), or a value. */
export type MergeFinal =
  | { readonly state: "undecided" }
  | { readonly state: "none" }
  | { readonly state: "value"; readonly value: unknown };

/**
 * The final column: the stored value kept, the hotel's taken, the reviewer's edit, or nothing yet.
 *
 * @example
 * mergeFinal(item); // { state: "value", value: "Udaipur" }
 */
export function mergeFinal(item: HotelMergeItem): MergeFinal {
  switch (item.resolved) {
    case null:
      return { state: "undecided" };
    case "keep":
      return { state: "value", value: item.current };
    case "edit":
      return { state: "value", value: item.decision?.value ?? null };
    case "decline":
      return { state: "none" };
    default:
      return { state: "value", value: item.incoming };
  }
}

/**
 * The extras a decision may carry: an edited value, the contact or row it updates, a row's or photo's
 * choices.
 */
export type DecisionExtras = Partial<Omit<HotelMergeDecisionEntry, "decision" | "valueHash">>;

/**
 * The draft with one item decided, on the value the reviewer saw (its hash). A contact keeps its primary
 * flag; an edit keeps its value only while it stays an edit.
 *
 * @example
 * withDecision(draft, item, "take");
 */
export function withDecision(
  draft: HotelReviewDraft,
  item: HotelMergeItem,
  decision: HotelMergeDecision,
  extras: DecisionExtras = {},
): HotelReviewDraft {
  const previous = draft.decisions[item.key];
  const entry: HotelMergeDecisionEntry = {
    decision,
    valueHash: item.valueHash,
    ...(item.kind === "contact" && previous?.makePrimary ? { makePrimary: true } : {}),
    ...extras,
  };
  return { ...draft, decisions: { ...draft.decisions, [item.key]: entry } };
}

/**
 * The draft with a contact made the primary, or not: one primary only, so making one clears the others.
 * A contact with no decision yet takes the one it resolves to.
 */
export function withPrimary(
  draft: HotelReviewDraft,
  item: HotelMergeItem,
  isPrimary: boolean,
): HotelReviewDraft {
  const decisions: HotelReviewDraft["decisions"] = {};
  for (const [key, entry] of Object.entries(draft.decisions)) {
    decisions[key] = isPrimary && entry.makePrimary ? { ...entry, makePrimary: null } : entry;
  }
  const current = decisions[item.key];
  const decision = current?.decision ?? item.resolved ?? item.suggested;
  if (decision === null) return { ...draft, decisions };
  const base = current ?? { decision, valueHash: item.valueHash };
  decisions[item.key] = { ...base, makePrimary: isPrimary || null };
  return { ...draft, decisions };
}

/**
 * The items a bulk "Use the hotel's" may decide: plain fields still undecided, where taking the hotel's
 * value is allowed, never an identity field, client text, a flagged value or anything needing a call.
 */
export function bulkTakeItems(items: readonly HotelMergeItem[]): HotelMergeItem[] {
  return items.filter(
    (item) =>
      item.kind === "field" &&
      item.resolved === null &&
      item.options.includes("take") &&
      !item.isIdentity &&
      !item.isEditOnly &&
      item.flags.length === 0 &&
      !item.needsConfirmation,
  );
}

/** The draft with every bulk item taken. */
export function withBulkTake(
  draft: HotelReviewDraft,
  items: readonly HotelMergeItem[],
): HotelReviewDraft {
  return bulkTakeItems(items).reduce((next, item) => withDecision(next, item, "take"), draft);
}

/** The draft with a field group ticked as verified by the form, or not. */
export function withVerify(
  draft: HotelReviewDraft,
  group: HotelMergeVerifyGroup,
  isOn: boolean,
): HotelReviewDraft {
  const others = draft.verify.filter((entry) => entry !== group);
  return { ...draft, verify: isOn ? [...others, group] : others };
}

/** The draft with the override reason set, or cleared when blank. */
export function withOverride(draft: HotelReviewDraft, reason: string): HotelReviewDraft {
  const trimmed = reason.trim();
  return { ...draft, overrideReason: trimmed === "" ? null : trimmed };
}

/** The draft with the new hotel's destination or web address changed. */
export function withNewHotel(
  draft: HotelReviewDraft,
  change: Partial<HotelMergeNewHotel>,
): HotelReviewDraft {
  return { ...draft, newHotel: { ...draft.newHotel, ...change } };
}

/** How an edited value is typed: a list, a number, or text. */
export type MergeEditKind = "list" | "number" | "text";

/** The kind of value an item takes, from the values it shows. */
export function mergeEditKind(item: HotelMergeItem): MergeEditKind {
  if (isRowItem(item) || item.kind === "photo") return "text";
  const sample = item.incoming ?? item.current;
  if (Array.isArray(sample)) return "list";
  return typeof sample === "number" ? "number" : "text";
}

/** The text an edit starts from: the hotel's value, else AMPM's. */
export function mergeEditStart(item: HotelMergeItem): string {
  if (isRowItem(item) || item.kind === "photo") return itemTextStart(item);
  const sample = item.decision?.value ?? item.incoming ?? item.current;
  if (Array.isArray(sample)) return sample.map(String).join("\n");
  return sample === null || sample === undefined ? "" : String(sample);
}

/**
 * The typed text as the value an edit sends, or null when it does not fit: a list one item per line, a
 * finite number, or trimmed text.
 *
 * @example
 * mergeEditValue("list", "Spa\nPool"); // ["Spa", "Pool"]
 */
export function mergeEditValue(kind: MergeEditKind, text: string): HotelMergeEditValue | null {
  if (kind === "list") {
    const lines = text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
    return lines.length === 0 ? null : lines;
  }
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (kind === "text") return trimmed;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}
