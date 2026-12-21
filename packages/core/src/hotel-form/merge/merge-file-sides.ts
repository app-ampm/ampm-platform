import type { HotelMergeDecisionEntry, HotelMergeItem } from "../../schemas/hotel-form-merge";
import { liveDecision, type MergeFile } from "./merge-types";

/*
 * What a file or photo item shows and offers (plan §4.6 Files; D-269): one the request still holds is
 * adopted or declined; one an earlier merge filed on the hotel is AMPM's already, so a reopened form
 * reads it as the same as ours. That offers no decision, writes nothing and leaves the hotel's copy alone.
 */

const FILE_OPTIONS = ["adopt", "decline"] as const;

/** The parts of an item that depend on whether AMPM already has its file. */
export type MergeFileSides = Pick<
  HotelMergeItem,
  "current" | "incoming" | "isSame" | "options" | "decision" | "resolved"
>;

/**
 * A file's two sides, its options, and the stored decision while it still holds.
 *
 * @example
 * fileSides({ ...file, isAdopted: true }, valueHash, undefined).isSame; // true: nothing to decide
 */
export function fileSides(
  file: MergeFile,
  valueHash: string,
  stored: HotelMergeDecisionEntry | undefined,
): MergeFileSides {
  const incoming = {
    name: file.name,
    kind: file.kind,
    sizeBytes: file.sizeBytes,
    caption: file.caption,
  };
  if (file.isAdopted) {
    return {
      current: incoming,
      incoming,
      isSame: true,
      options: [],
      decision: null,
      resolved: null,
    };
  }
  const decision = liveDecision(stored, valueHash, FILE_OPTIONS);
  return {
    current: null,
    incoming,
    isSame: false,
    options: [...FILE_OPTIONS],
    decision,
    resolved: decision?.decision ?? null,
  };
}
