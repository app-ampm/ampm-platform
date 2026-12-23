import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, lines 503-523 of docs/permission-matrix.md, written by hand from the document,
 * line by line (src/transitions-rows.golden.test.ts): the hotel information request (D-188 §2), whose
 * moves a hotel's people cause are the System's, since the table names no hotel actor; and the contract
 * (D-324), whose five rows name everybody who may change one of the two kinds.
 */

/**
 * The rows of §7 lines 503-512, in the document's order.
 *
 * @example
 * TRANSITIONS_498_TO_507.find((row) => row.line === 511)?.system; // true: a deleted hotel's request
 */
export const TRANSITIONS_498_TO_507: readonly GoldenTransition[] = [
  // Hotel information request
  {
    line: 503,
    entity: "hotel_info_request",
    from: ["open"],
    to: ["submitted"],
    system: true,
  },
  {
    line: 504,
    entity: "hotel_info_request",
    from: ["submitted"],
    to: ["in_review"],
    movers: ["SA", "HT"],
  },
  {
    line: 505,
    entity: "hotel_info_request",
    from: ["in_review"],
    to: ["submitted"],
    movers: ["SA", "HT"],
  },
  {
    line: 506,
    entity: "hotel_info_request",
    from: ["in_review", "submitted"],
    to: ["changes_requested"],
    movers: ["SA", "HT"],
  },
  {
    line: 507,
    entity: "hotel_info_request",
    from: ["changes_requested"],
    to: ["submitted"],
    system: true,
  },
  {
    line: 508,
    entity: "hotel_info_request",
    from: ["in_review"],
    to: ["merged"],
    movers: ["SA", "HT"],
  },
  {
    line: 509,
    entity: "hotel_info_request",
    from: ["submitted", "in_review"],
    to: ["rejected"],
    movers: ["SA", "HT"],
  },
  {
    line: 510,
    entity: "hotel_info_request",
    from: ["open", "changes_requested"],
    to: ["revoked"],
    movers: ["SA", "HT"],
    system: true,
  },
  {
    line: 511,
    entity: "hotel_info_request",
    from: ["submitted", "in_review"],
    to: ["revoked"],
    system: true,
  },
  {
    line: 512,
    entity: "hotel_info_request",
    from: ["merged"],
    to: ["changes_requested"],
    movers: ["SA", "HT"],
  },
];

const CONTRACT_MOVERS = ["SA", "HT", "PM (a)", "VC", "FA"] as const;

/**
 * The rows of §7 lines 519-523, in the document's order.
 *
 * @example
 * TRANSITIONS_519_TO_523.find((row) => row.line === 520)?.to; // ["signed"]
 */
export const TRANSITIONS_519_TO_523: readonly GoldenTransition[] = [
  // Contract
  {
    line: 519,
    entity: "contract",
    from: ["draft"],
    to: ["sent"],
    movers: CONTRACT_MOVERS,
  },
  {
    line: 520,
    entity: "contract",
    from: ["draft", "sent"],
    to: ["signed"],
    movers: CONTRACT_MOVERS,
  },
  {
    line: 521,
    entity: "contract",
    from: ["signed"],
    to: ["active"],
    movers: CONTRACT_MOVERS,
  },
  {
    line: 522,
    entity: "contract",
    from: ["signed", "active"],
    to: ["completed"],
    movers: CONTRACT_MOVERS,
  },
  {
    line: 523,
    entity: "contract",
    from: ["draft", "sent", "signed", "active"],
    to: ["terminated"],
    movers: CONTRACT_MOVERS,
  },
];
