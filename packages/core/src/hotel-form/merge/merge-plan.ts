import { canonicalJson } from "../../canonical-json";
import type {
  HotelMergeItem,
  HotelMergeNote,
  HotelMergeSeen,
} from "../../schemas/hotel-form-merge";
import { contactItems } from "./merge-contact-items";
import { fieldItems } from "./merge-field-items";
import { HOTEL_MERGE_COLUMNS } from "./merge-fields";
import { fileItems } from "./merge-file-items";
import type { MergeInput } from "./merge-types";
import { mergeWarnings } from "./merge-warnings";

/*
 * The merge planner (D-198; plan §4.6): the review's items, what is warned of and what blocks Apply, what
 * the review saw of the catalogue, and the plan hash. The hash covers the revision, its answers' hash,
 * every item's value hash and resolved decision, the ticked verifications, the override reason, a new
 * hotel's destination and web address, and the seen tokens; so merge-preview and merge answer 409 when
 * anything a decision rests on has moved. Pure: the API hashes with Node's SHA-256.
 */

/** What blocks Apply, in TW-100's words. */
export const HOTEL_MERGE_BLOCKER_COPY = {
  undecided: "Decide this before Apply",
  unconfirmed: "Record how you confirmed this contact's details before Apply",
  twoPrimaries: "Only one contact can be the primary",
  needsOverride:
    "The hotel said No to showing its details: give a reason to change an active hotel's client fields",
  noDestination: "Choose an existing destination for the new hotel",
  slugTaken: "Another hotel has this web address: choose another",
  noName: "The new hotel needs a name",
} as const;

const COPY = HOTEL_MERGE_BLOCKER_COPY;

/** What the planner answers. */
export interface MergePlan {
  readonly items: readonly HotelMergeItem[];
  readonly warnings: readonly HotelMergeNote[];
  readonly blockers: readonly HotelMergeNote[];
  readonly seen: HotelMergeSeen;
  readonly planHash: string;
}

const writes = (item: HotelMergeItem): boolean =>
  item.resolved === "take" || item.resolved === "edit" || item.resolved === "create";

function itemBlockers(items: readonly HotelMergeItem[]): HotelMergeNote[] {
  return items.flatMap((item): HotelMergeNote[] => {
    if (!item.isSame && item.resolved === null) {
      return [{ code: "undecided", message: COPY.undecided, itemKey: item.key }];
    }
    if (item.needsConfirmation && !item.isConfirmed) {
      return [{ code: "unconfirmed", message: COPY.unconfirmed, itemKey: item.key }];
    }
    return [];
  });
}

function primaryBlockers(items: readonly HotelMergeItem[]): HotelMergeNote[] {
  const primaries = items.filter(
    (item) => item.kind === "contact" && writes(item) && item.decision?.makePrimary === true,
  );
  return primaries.length > 1
    ? [{ code: "two_primaries", message: COPY.twoPrimaries, itemKey: null }]
    : [];
}

/** A No (or no answer) to 7.5 holds back an active hotel's client fields unless a reason is given. */
function overrideBlockers(input: MergeInput, items: readonly HotelMergeItem[]): HotelMergeNote[] {
  if (input.photoPermission === "yes" || input.hotel?.status !== "active") return [];
  if (input.draft.overrideReason) return [];
  const writesClient = items.some(
    (item) => item.kind === "field" && item.audience === "client" && writes(item),
  );
  return writesClient
    ? [{ code: "needs_override", message: COPY.needsOverride, itemKey: null }]
    : [];
}

function newHotelBlockers(input: MergeInput, items: readonly HotelMergeItem[]): HotelMergeNote[] {
  if (input.hotel !== null) return [];
  const name = items.find((item) => item.key === "field:name");
  return [
    ...(input.newHotelChecks.hasDestination
      ? []
      : [{ code: "no_destination", message: COPY.noDestination }]),
    ...(input.newHotelChecks.isSlugTaken ? [{ code: "slug_taken", message: COPY.slugTaken }] : []),
    ...(name !== undefined && writes(name) ? [] : [{ code: "no_name", message: COPY.noName }]),
  ].map((blocker) => ({ ...blocker, itemKey: null }));
}

/** What the review saw: the hash of the hotel's compared columns, and each live contact's `updated_at`. */
export function seenOf(input: MergeInput): HotelMergeSeen {
  const fields = input.hotel?.fields;
  const columns =
    fields === undefined
      ? null
      : HOTEL_MERGE_COLUMNS.map((column) => [column, fields[column] ?? null]);
  const contacts = [...input.contacts]
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((contact) => ({ id: contact.id, updatedAt: contact.updatedAt }));
  return { hotel: columns === null ? null : input.hash(canonicalJson(columns)), contacts };
}

function planHashOf(
  input: MergeInput,
  items: readonly HotelMergeItem[],
  seen: HotelMergeSeen,
): string {
  const decided = items.map((item) => [
    item.key,
    item.valueHash,
    item.resolved,
    item.decision?.value ?? null,
    item.decision?.contactId ?? null,
    item.decision?.makePrimary ?? null,
  ]);
  return input.hash(
    canonicalJson({
      revision: input.revision,
      answersHash: input.answersHash,
      decided,
      verify: [...input.draft.verify].sort(),
      overrideReason: input.draft.overrideReason ?? null,
      newHotel: input.hotel === null ? (input.draft.newHotel ?? null) : null,
      seen,
    }),
  );
}

/**
 * Plans a merge from what the API loaded: the items, warnings, blockers, seen tokens and plan hash.
 *
 * @example
 * const plan = planMerge({ ...loaded, hash: (text) => createHash("sha256").update(text).digest("hex") });
 * plan.blockers.length === 0; // Apply may run
 */
export function planMerge(input: MergeInput): MergePlan {
  const items = [...fieldItems(input), ...contactItems(input), ...fileItems(input)];
  const seen = seenOf(input);
  return {
    items,
    warnings: mergeWarnings(input.answers, input.submittedAt, items),
    blockers: [
      ...itemBlockers(items),
      ...primaryBlockers(items),
      ...overrideBlockers(input, items),
      ...newHotelBlockers(input, items),
    ],
    seen,
    planHash: planHashOf(input, items, seen),
  };
}
