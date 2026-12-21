import { canonicalJson } from "../../canonical-json";
import { canonicalFieldValue, fieldChanges } from "../../hotel-change-set";
import { catalogueStars } from "../../hotel-stars";
import type {
  HotelMergeDecision,
  HotelMergeEditValue,
  HotelMergeFlag,
  HotelMergeItem,
} from "../../schemas/hotel-form-merge";
import { HOTEL_MERGE_FIELDS, type MergeFieldRule, TOTAL_EVENT_SPACE } from "./merge-fields";
import { checkOurs, oursParts } from "./merge-ours";
import { textFlags } from "./merge-text-flags";
import { liveDecision, type MergeCatalogue, type MergeInput } from "./merge-types";

/*
 * The review's field items (plan §4.6 Fields): one per hotel field the hotel answered. A blank answer is
 * no item (it never clears). Where the values agree there is nothing to decide; where AMPM has nothing,
 * the hotel's value is the default; where they differ, or for an identity field, client free text or a
 * value holding contact details, there is no default and the reviewer decides.
 */

/** The stored side of an item: the column, or both columns of the area pair. */
function currentOf(entry: MergeFieldRule, fields: MergeCatalogue | null): unknown {
  if (fields === null) return null;
  if (entry.field !== "totalEventSpace") return fields[entry.field] ?? null;
  const sqm = fields[TOTAL_EVENT_SPACE.sqm] ?? null;
  const sqft = fields[TOTAL_EVENT_SPACE.sqft] ?? null;
  return sqm === null && sqft === null ? null : { sqm, sqft };
}

/** Whether the hotel's value is already what AMPM has. */
function isSameValue(entry: MergeFieldRule, current: unknown, incoming: unknown): boolean {
  if (entry.field === "totalEventSpace") {
    const stored: Record<string, unknown> =
      current !== null && typeof current === "object" ? { ...current } : {};
    const given: Record<string, unknown> =
      incoming !== null && typeof incoming === "object" ? { ...incoming } : {};
    return Object.entries(given).every(([unit, value]) => stored[unit] === value);
  }
  if (entry.field === "starCategory" && typeof current === "string") {
    return catalogueStars(current) === incoming;
  }
  const fields = { v: entry.kind };
  return fieldChanges({ v: current }, { v: incoming }, fields).length === 0;
}

function optionsOf(entry: MergeFieldRule, isSame: boolean): HotelMergeDecision[] {
  if (isSame) return [];
  if (entry.isClientText) return ["keep", "edit"];
  return entry.isEditable ? ["keep", "take", "edit"] : ["keep", "take"];
}

function suggestedOf(
  entry: MergeFieldRule,
  current: unknown,
  flags: readonly HotelMergeFlag[],
): HotelMergeDecision | null {
  if (entry.isIdentity || entry.isClientText || flags.length > 0) return null;
  return current === null ? "take" : null;
}

/**
 * Whether a typed value fits the field: its kind, and text within the column's length.
 *
 * @example
 * fitsField(HOTEL_MERGE_FIELDS[0], "Lake Palace"); // true
 */
export function fitsField(
  entry: MergeFieldRule,
  value: HotelMergeEditValue | null | undefined,
): boolean {
  if (value === null || value === undefined) return false;
  if (entry.kind === "number") return typeof value === "number" && value >= 0;
  if (entry.kind === "boolean") return typeof value === "boolean";
  if (entry.kind === "list") return Array.isArray(value);
  return typeof value === "string" && value.length <= entry.maxLength;
}

function fieldItem(entry: MergeFieldRule, input: MergeInput): HotelMergeItem | null {
  const incoming = canonicalFieldValue(entry.read(input.answers), entry.kind);
  if (incoming === null) return null;
  const key = `field:${entry.field}`;
  const current = canonicalFieldValue(currentOf(entry, input.hotel?.fields ?? null), entry.kind);
  const isSame = current !== null && isSameValue(entry, current, incoming);
  const flags = typeof incoming === "string" ? textFlags(incoming) : [];
  const options = optionsOf(entry, isSame);
  const valueHash = input.hash(canonicalJson({ key, incoming }));
  const stored = liveDecision(input.draft.decisions[key], valueHash, options);
  const fitting = stored?.decision === "edit" && !fitsField(entry, stored.value) ? null : stored;
  const ours = checkOurs(input, key, current, fitting);
  return {
    key,
    kind: "field",
    section: entry.section,
    field: entry.field,
    audience: entry.audience,
    current,
    incoming,
    valueHash,
    isSame,
    isIdentity: entry.isIdentity,
    isEditOnly: entry.isClientText,
    flags,
    options,
    ...oursParts(ours, isSame, suggestedOf(entry, current, flags)),
    match: null,
    needsConfirmation: false,
    isConfirmed: false,
    slot: null,
    suggestedVenueType: null,
    rowKey: null,
    isShowable: false,
  };
}

/**
 * The field items of a review, in the order {@link HOTEL_MERGE_FIELDS} lists the fields.
 *
 * @example
 * fieldItems(input).filter((item) => item.resolved === null && !item.isSame); // what is undecided
 */
export function fieldItems(input: MergeInput): HotelMergeItem[] {
  return HOTEL_MERGE_FIELDS.flatMap((entry) => {
    const item = fieldItem(entry, input);
    return item === null ? [] : [item];
  });
}
