import type { HotelFormFileSlot } from "../../schemas/hotel-form-files";
import type { HotelMergeDecision, HotelMergeItem } from "../../schemas/hotel-form-merge";
import { areaWrite } from "../../hotel-units";
import {
  changesChannel,
  contactValue,
  type MergeContactValue,
  targetOf,
} from "./merge-contact-items";
import { TOTAL_EVENT_SPACE } from "./merge-fields";
import { rowWrites, type MergePhotoWrite, type MergeRowWrite } from "./merge-row-writes";
import type { MergeInput } from "./merge-types";

/*
 * What a planned merge writes (D-198, D-200; plan §4.6 Apply): the hotel's columns, each contact, room
 * and venue to add or update, each document and photo to adopt or decline, and one change-log entry per
 * field decided. Derived from the plan's items and what they were planned on, so the API writes exactly
 * what the preview showed.
 */

/** One field's change-log entry: Keep is logged too, with the value it kept. */
export interface MergeFieldChange {
  readonly field: string;
  readonly decision: Extract<HotelMergeDecision, "take" | "edit" | "keep">;
  readonly audience: "client" | "internal";
  readonly before: unknown;
  readonly after: unknown;
}

/** A contact to add, or to update with the hotel's values (a blank never clears). */
export interface MergeContactWrite {
  readonly itemKey: string;
  readonly decision: "create" | "take";
  readonly contactId: string | null;
  readonly before: MergeContactValue | null;
  readonly values: MergeContactValue;
  readonly makePrimary: boolean;
  /** The stored email the change is told to, when the phone or email changes. */
  readonly previousEmail: string | null;
}

/** A file to adopt onto the hotel or decline. */
export interface MergeFileWrite {
  readonly fileId: string;
  readonly slot: HotelFormFileSlot;
  readonly isAdopted: boolean;
}

/** Everything a merge writes. */
export interface MergeWrites {
  readonly hotel: Readonly<Record<string, unknown>>;
  readonly fieldChanges: readonly MergeFieldChange[];
  readonly contacts: readonly MergeContactWrite[];
  readonly files: readonly MergeFileWrite[];
  readonly rows: readonly MergeRowWrite[];
  readonly photos: readonly MergePhotoWrite[];
}

/** What the writes read beside the items: the hotel's live contacts and rows, the revision's files. */
export type MergeWriteSource = Pick<MergeInput, "contacts" | "rooms" | "venues" | "files">;

function valueOf(item: HotelMergeItem): unknown {
  return item.resolved === "edit" ? (item.decision?.value ?? null) : item.incoming;
}

/** An item's side as an object of its keys; anything else as no keys. */
function entriesOf(value: unknown): Readonly<Record<string, unknown>> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

/** The columns one field item writes: the pair settled by the units rule for the total event space. */
function columnsOf(item: HotelMergeItem, field: string): Record<string, unknown> {
  if (field !== "totalEventSpace") return { [field]: valueOf(item) };
  const given =
    item.incoming !== null && typeof item.incoming === "object" && !Array.isArray(item.incoming)
      ? item.incoming
      : {};
  const stored =
    item.current !== null && typeof item.current === "object" && !Array.isArray(item.current)
      ? item.current
      : {};
  const settled = areaWrite(
    {
      sqm: numberOrNull(given["sqm"]) ?? undefined,
      sqft: numberOrNull(given["sqft"]) ?? undefined,
    },
    numberOrNull(stored["sqft"]),
  );
  return {
    ...(settled.sqm === undefined ? {} : { [TOTAL_EVENT_SPACE.sqm]: settled.sqm }),
    ...(settled.sqft === undefined ? {} : { [TOTAL_EVENT_SPACE.sqft]: settled.sqft }),
  };
}

function fieldWrites(items: readonly HotelMergeItem[]) {
  const hotel: Record<string, unknown> = {};
  const changes: MergeFieldChange[] = [];
  for (const item of items) {
    const { field, resolved } = item;
    if (item.kind !== "field" || field === null || item.isSame) continue;
    if (resolved !== "take" && resolved !== "edit" && resolved !== "keep") continue;
    if (resolved !== "keep") Object.assign(hotel, columnsOf(item, field));
    const after = resolved === "keep" ? item.current : valueOf(item);
    changes.push({
      field,
      decision: resolved,
      audience: item.audience,
      before: item.current,
      after,
    });
  }
  return { hotel, changes };
}

function contactWrite(
  item: HotelMergeItem,
  contacts: MergeWriteSource["contacts"],
): MergeContactWrite | null {
  if (item.kind !== "contact" || (item.resolved !== "create" && item.resolved !== "take"))
    return null;
  const candidates = contacts.filter((contact) => item.match?.ids.includes(contact.id));
  const target = item.resolved === "take" ? targetOf(item.decision, candidates) : null;
  const before = target === null ? null : contactValue(target);
  const incoming = entriesOf(item.incoming);
  const values = contactValue({
    name: str(incoming["name"]),
    roleTitle: str(incoming["roleTitle"]),
    phone: str(incoming["phone"]),
    email: str(incoming["email"]),
  });
  const channelMoves = before !== null && changesChannel(before, values);
  return {
    itemKey: item.key,
    decision: item.resolved,
    contactId: target?.id ?? null,
    before,
    values,
    makePrimary: item.decision?.makePrimary === true,
    previousEmail: channelMoves ? (before?.email ?? null) : null,
  };
}

function str(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/**
 * The writes a plan's items make.
 *
 * @example
 * const writes = mergeWrites(plan.items, input);
 * Object.keys(writes.hotel); // the columns the merge changes
 */
export function mergeWrites(
  items: readonly HotelMergeItem[],
  source: MergeWriteSource,
): MergeWrites {
  const { hotel, changes } = fieldWrites(items);
  return {
    hotel,
    fieldChanges: changes,
    ...rowWrites(items, source),
    contacts: items.flatMap((item) => {
      const write = contactWrite(item, source.contacts);
      return write === null ? [] : [write];
    }),
    files: items.flatMap((item) =>
      item.kind === "file" && item.slot !== null && item.resolved !== null
        ? [
            {
              fileId: item.key.slice("file:".length),
              slot: item.slot,
              isAdopted: item.resolved === "adopt",
            },
          ]
        : [],
    ),
  };
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * The title an adopted fact sheet is filed under on the hotel (plan §4.6 Files), from the month the hotel
 * gave; the plain "Fact sheet" when it gave none.
 *
 * @example
 * factSheetTitle("2026-09"); // "Fact sheet (as of September 2026)"
 */
export function factSheetTitle(asOf: string | null | undefined): string {
  const [year, month] = (asOf ?? "").split("-");
  const name = MONTHS[Number(month) - 1];
  return year && name ? `Fact sheet (as of ${name} ${year})` : "Fact sheet";
}
