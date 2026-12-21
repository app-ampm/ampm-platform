import { canonicalJson } from "../../canonical-json";
import type {
  HotelMergeDecision,
  HotelMergeDecisionEntry,
  HotelMergeItem,
  HotelMergePreview,
  HotelReviewDraft,
} from "../../schemas/hotel-form-merge";
import type { MergeInput } from "./merge-types";

/*
 * AMPM's own side of a review, and what happens when it changes under the reviewer (D-271; plan §4.6). A
 * decision is made on both sides: the hotel's value (its `valueHash`) and AMPM's. The draft keeps a hash
 * of AMPM's side of each item as the reviewer last saw it. When a colleague edits that value meanwhile,
 * a decision to write over it lapses and the item is decided again; one that writes over nothing (keep
 * ours, add as new) holds.
 */

/** What an item's own side comes to, against what the reviewer last saw of it. */
export interface OursCheck {
  readonly currentHash: string;
  /** Whether AMPM's side changed since. */
  readonly hasMoved: boolean;
  /** The stored decision, unless it would write over that change. */
  readonly decision: HotelMergeDecisionEntry | null;
}

/** Whether a decision writes over something AMPM has: a value, a row, or who the primary contact is. */
function writesOver(entry: HotelMergeDecisionEntry): boolean {
  return entry.decision === "take" || entry.decision === "edit" || entry.makePrimary === true;
}

/** What of AMPM's an item compares can follow from its decision: the row, contact or primary it names. */
function namesTheSame(
  before: HotelMergeDecisionEntry | undefined,
  after: HotelMergeDecisionEntry | undefined,
): boolean {
  return (
    (before?.rowId ?? null) === (after?.rowId ?? null) &&
    (before?.contactId ?? null) === (after?.contactId ?? null) &&
    (before?.makePrimary ?? false) === (after?.makePrimary ?? false)
  );
}

/**
 * Checks AMPM's side of an item against the draft, and drops the stored decision when it no longer holds.
 *
 * @example
 * checkOurs(input, "field:minNights", 15, taken).decision; // null: it was 12 when they chose
 */
export function checkOurs(
  input: Pick<MergeInput, "draft" | "hash">,
  key: string,
  ours: unknown,
  stored: HotelMergeDecisionEntry | null,
): OursCheck {
  const currentHash = input.hash(canonicalJson({ key, ours }));
  // A decision the hotel's new answer dropped may have named another row: what was seen is not this one.
  const isOther = stored === null && !namesTheSame(input.draft.decisions[key], undefined);
  const seen = isOther ? undefined : input.draft.ours?.[key];
  const hasMoved = seen !== undefined && seen !== currentHash;
  const lapses = hasMoved && stored !== null && writesOver(stored);
  return { currentHash, hasMoved, decision: lapses ? null : stored };
}

function oursOf(
  item: HotelMergeItem,
  before: HotelReviewDraft,
  next: HotelReviewDraft,
): string | null {
  const [was, is] = [before.decisions[item.key], next.decisions[item.key]];
  if (item.isMoved && was === is) return before.ours?.[item.key] ?? null;
  return namesTheSame(was, is) ? item.currentHash : null;
}

/** The parts of an item that say what is decided, and whether it has to be decided again. */
export type OursParts = Pick<
  HotelMergeItem,
  "currentHash" | "isMoved" | "suggested" | "decision" | "resolved"
>;

/**
 * What an item comes to: the decision that holds, else its suggestion. Nothing is left to decide where
 * both sides agree, and an item whose own side moved has no suggestion: the reviewer has not seen what it
 * would write over.
 *
 * @example
 * oursParts(checkOurs(input, key, current, stored), isSame, "take").resolved;
 */
export function oursParts(
  { currentHash, hasMoved, decision }: OursCheck,
  isSame: boolean,
  offered: HotelMergeDecision | null,
): OursParts {
  const suggested = isSame || hasMoved ? null : offered;
  const resolved = isSame ? null : (decision?.decision ?? suggested);
  const isMoved = hasMoved && !isSame && resolved === null;
  return { currentHash, isMoved, suggested, decision, resolved };
}

/**
 * A draft about to be saved, with AMPM's side of every item as the held preview shows it. An item still to
 * be decided again keeps what was seen before, so it stays so; one whose new decision names another row,
 * contact or primary is left for the API to fill in, since this preview does not show that yet. `next` is
 * made from the preview's own draft: an entry it did not replace is the same object.
 *
 * @example
 * save({ baseVersion: preview.reviewVersion, draft: withOurs(preview, next) });
 */
export function withOurs(
  preview: Pick<HotelMergePreview, "draft" | "items">,
  next: HotelReviewDraft,
): HotelReviewDraft {
  const ours: Record<string, string> = {};
  for (const item of preview.items) {
    const seen = oursOf(item, preview.draft, next);
    if (seen !== null) ours[item.key] = seen;
  }
  return { ...next, ours };
}

/**
 * A draft with AMPM's side filled in for each item it does not name, as the plan reads it now.
 *
 * @example
 * fillOurs(body.draft, planMerge({ ...input, draft: body.draft }).items);
 */
export function fillOurs(
  draft: HotelReviewDraft,
  items: readonly HotelMergeItem[],
): HotelReviewDraft {
  const ours: Record<string, string> = { ...draft.ours };
  for (const { key, currentHash } of items) {
    if (currentHash !== null) ours[key] ??= currentHash;
  }
  return { ...draft, ours };
}
