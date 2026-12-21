import { canonicalJson } from "../../canonical-json";
import {
  matchRowsByName,
  similarRows,
  suggestVenueType,
  type HotelRowMatch,
} from "../../hotel-row-match";
import type {
  HotelMergeDecision,
  HotelMergeDecisionEntry,
  HotelMergeItem,
} from "../../schemas/hotel-form-merge";
import {
  changedColumns,
  MERGE_ROOM_COLUMNS,
  MERGE_VENUE_COLUMNS,
  roomRowValue,
  ROW_DESCRIPTION,
  storedRowValue,
  venueRowValue,
  type MergeRowValue,
} from "./merge-row-values";
import { checkOurs, oursParts, type OursCheck } from "./merge-ours";
import { textFlags } from "./merge-text-flags";
import { liveDecision, type MergeInput, type MergeRow } from "./merge-types";

/*
 * The review's room and venue items (D-200; plan §4.6 Rows): one per named row the hotel gave, keyed by
 * its form row id. A row matches the hotel's live rows by normalised name (as the imports do):
 * - one exact match is pre-selected as "Use the hotel's", unless the row's text holds contact details;
 * - no exact match: similar names are suggested and the reviewer picks one, adds the row, or skips it;
 *   with nothing similar, "Add as new" is suggested;
 * - two live rows of the name: the reviewer picks one;
 * - a name the hotel gave twice: only Keep (skip) is offered.
 * "Use the hotel's" updates the row the decision names (`rowId`), else the exact match. A row is never
 * deleted or recreated, since rate items point at rows.
 */

/** A row kind: its items' prefix, its form section and how its values read. */
export type MergeRowKind = "room" | "venue";

interface RowSource {
  readonly rowId: string;
  readonly name: string;
  readonly value: MergeRowValue;
}

const COLUMNS = { room: MERGE_ROOM_COLUMNS, venue: MERGE_VENUE_COLUMNS } as const;
const SECTION = { room: "rooms", venue: "venues" } as const;

/** What reading a hotel's live rows needs. */
export type MergeRowsOf = Pick<MergeInput, "rooms" | "venues">;

/** The hotel's live rows of a kind. */
export function liveRowsOf(input: MergeRowsOf, kind: MergeRowKind): readonly MergeRow[] {
  return kind === "room" ? input.rooms : input.venues;
}

/** A stored row's columns, as the review compares them. */
export function storedValueOf(row: MergeRow, kind: MergeRowKind): MergeRowValue {
  return storedRowValue(row.fields, COLUMNS[kind]);
}

/** What the review offers for a row, and the candidates "Use the hotel's" may update. */
interface Offer {
  readonly options: readonly HotelMergeDecision[];
  readonly candidates: readonly MergeRow[];
  readonly exact: MergeRow | null;
  readonly by: "name" | "similar" | null;
}

function offerOf(
  match: HotelRowMatch<MergeRow>,
  similar: readonly MergeRow[],
  hasRows: boolean,
): Offer {
  switch (match.match) {
    case "existing":
      return { options: ["take", "keep"], candidates: [match.row], exact: match.row, by: "name" };
    case "ambiguous":
      return { options: ["take", "keep"], candidates: match.rows, exact: null, by: "name" };
    case "repeated":
      return { options: ["keep"], candidates: [], exact: null, by: null };
    case "new":
      return {
        options: hasRows ? ["create", "take", "keep"] : ["create", "keep"],
        candidates: similar,
        exact: null,
        by: similar.length > 0 ? "similar" : null,
      };
  }
}

/**
 * The row "Use the hotel's" updates: the one the decision names, if it is a live row of the kind, else
 * the exact match; null when there is neither.
 *
 * @example
 * rowTarget(item.decision, input.rooms, exact)?.id;
 */
export function rowTarget(
  decision: HotelMergeDecisionEntry | null | undefined,
  liveRows: readonly MergeRow[],
  exact: MergeRow | null,
): MergeRow | null {
  if (decision?.rowId) return liveRows.find((row) => row.id === decision.rowId) ?? null;
  return exact;
}

function suggestedOf(offer: Offer, flagged: boolean, match: HotelRowMatch<MergeRow>) {
  if (match.match === "repeated") return "keep";
  if (offer.exact !== null) return flagged ? null : "take";
  return match.match === "new" && offer.candidates.length === 0 ? "create" : null;
}

/** A row item's fixed parts: the same for every room or venue item. */
const ROW_ITEM: Pick<
  HotelMergeItem,
  | "field"
  | "audience"
  | "isIdentity"
  | "isEditOnly"
  | "needsConfirmation"
  | "isConfirmed"
  | "slot"
  | "rowKey"
  | "isShowable"
> = {
  field: null,
  audience: "client",
  isIdentity: false,
  isEditOnly: false,
  needsConfirmation: false,
  isConfirmed: false,
  slot: null,
  rowKey: null,
  isShowable: false,
};

/** The stored decision when it still holds; "Use the hotel's" only with a row to update. */
function decisionOf(
  key: string,
  valueHash: string,
  offer: Offer,
  liveRows: readonly MergeRow[],
  input: MergeInput,
) {
  const stored = liveDecision(input.draft.decisions[key], valueHash, offer.options);
  return stored?.decision === "take" && rowTarget(stored, liveRows, offer.exact) === null
    ? null
    : stored;
}

/** AMPM's side of a row: the one the decision or the exact match names, as it is now. */
function oursCheckOf(
  input: MergeInput,
  kind: MergeRowKind,
  key: string,
  target: MergeRow | null,
  stored: HotelMergeDecisionEntry | null,
): OursCheck {
  const ours = target === null ? null : { id: target.id, values: storedValueOf(target, kind) };
  return checkOurs(input, key, ours, stored);
}

function rowItem(
  kind: MergeRowKind,
  source: RowSource,
  match: HotelRowMatch<MergeRow>,
  input: MergeInput,
): HotelMergeItem {
  const liveRows = liveRowsOf(input, kind);
  const offer = offerOf(match, similarRows(liveRows, source.name), liveRows.length > 0);
  const key = `${kind}:${source.rowId}`;
  const valueHash = input.hash(canonicalJson({ key, incoming: source.value }));
  const live = decisionOf(key, valueHash, offer, liveRows, input);
  const target = rowTarget(live, liveRows, offer.exact);
  const ours = oursCheckOf(input, kind, key, target, live);
  const shown = rowTarget(ours.decision, liveRows, offer.exact);
  const current = shown === null ? null : storedValueOf(shown, kind);
  const isSame =
    offer.exact !== null &&
    !ours.decision?.rowId &&
    changedColumns(source.value, current).length === 0;
  const notes = source.value[ROW_DESCRIPTION];
  const flags = typeof notes === "string" ? textFlags(notes) : [];
  const typeHint = kind === "venue" && source.value["venueType"] === undefined;
  return {
    ...ROW_ITEM,
    key,
    kind,
    section: SECTION[kind],
    current: current === null ? null : { ...current },
    incoming: { ...source.value },
    valueHash,
    isSame,
    flags,
    options: [...offer.options],
    ...oursParts(ours, isSame, suggestedOf(offer, flags.length > 0, match)),
    match: offer.by === null ? null : { by: offer.by, ids: offer.candidates.map((row) => row.id) },
    suggestedVenueType: typeHint ? suggestVenueType(source.name) : null,
  };
}

function itemsOf(kind: MergeRowKind, sources: readonly RowSource[], input: MergeInput) {
  const matches = matchRowsByName(
    liveRowsOf(input, kind),
    sources.map((source) => source.name),
  );
  return sources.map((source, index) => {
    const match = matches[index] ?? { match: "new" as const };
    return rowItem(kind, source, match, input);
  });
}

/** Named rows only: a row the hotel left unnamed is no row. */
function sourcesOf<R extends { readonly rowId: string; readonly name?: string | null | undefined }>(
  rows: readonly R[] | null | undefined,
  valueOf: (row: R) => MergeRowValue,
): RowSource[] {
  return (rows ?? []).flatMap((row) =>
    row.name ? [{ rowId: row.rowId, name: row.name, value: valueOf(row) }] : [],
  );
}

/**
 * The room and venue items of a review, in the form's order.
 *
 * @example
 * rowItems(input).filter((item) => item.kind === "venue" && item.resolved === "create");
 */
export function rowItems(input: MergeInput): HotelMergeItem[] {
  const { rooms, venues } = input.answers;
  return [
    ...itemsOf("room", sourcesOf(rooms.answers.rows, roomRowValue), input),
    ...itemsOf("venue", sourcesOf(venues.answers.rows, venueRowValue), input),
  ];
}
