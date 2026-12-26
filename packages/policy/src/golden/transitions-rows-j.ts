import type { GoldenTransition } from "./transitions-types";

/*
 * Golden table of §7, from line 680 of docs/permission-matrix.md, written by hand from the document, line by line
 * (src/transitions-rows.golden.test.ts): the records of the wedding day and of closing a wedding (phase 4).
 */

const WHO_CHECK = ["PM (a)", "HL (a)", "CD (a)", "VC (a)", "RG (a)", "SA"] as const;
/** Whoever runs the wedding: they leave a check out, and write the roster. */
const WHO_RUNS_IT = ["PM (a)", "HL (a)", "SA"] as const;
const WHO_ACTS = ["PM (a)", "VC", "SA"] as const;
const WHO_CUES = ["PM (a)", "HL (a)", "VC (a)", "SA"] as const;
const STAFF_ONLY = ["staff"] as const;
const WHO_THINGS = ["PM (a)", "VC", "HL (a)", "SA"] as const;

/**
 * The rows of §7 phase 4 added, in the document's order.
 *
 * @example
 * TRANSITIONS_OF_THE_DAY.find((row) => row.line === 683)?.movers; // ["PM (a)", "HL (a)", "SA"]
 */
export const TRANSITIONS_OF_THE_DAY: readonly GoldenTransition[] = [
  // Readiness check
  {
    line: 680,
    entity: "readiness_check",
    from: ["pending", "blocked"],
    to: ["done"],
    movers: WHO_CHECK,
  },
  { line: 681, entity: "readiness_check", from: ["pending"], to: ["blocked"], movers: WHO_CHECK },
  {
    line: 682,
    entity: "readiness_check",
    from: ["blocked", "done"],
    to: ["pending"],
    movers: WHO_CHECK,
  },
  {
    line: 683,
    entity: "readiness_check",
    from: ["pending", "blocked", "done"],
    to: ["not_applicable"],
    movers: WHO_RUNS_IT,
  },
  {
    line: 684,
    entity: "readiness_check",
    from: ["not_applicable"],
    to: ["pending"],
    movers: WHO_RUNS_IT,
  },
  // Exception to a check
  {
    line: 691,
    entity: "check_exception",
    from: ["none", "refused", "ended"],
    to: ["asked"],
    movers: WHO_CHECK,
  },
  { line: 692, entity: "check_exception", from: ["asked"], to: ["none"], movers: WHO_CHECK },
  {
    line: 693,
    entity: "check_exception",
    from: ["asked"],
    to: ["allowed", "refused"],
    movers: ["SA"],
  },
  {
    line: 694,
    entity: "check_exception",
    from: ["allowed"],
    to: ["ended"],
    movers: ["SA"],
    system: true,
  },
  {
    line: 695,
    entity: "check_exception",
    from: ["allowed", "refused", "ended"],
    to: ["none"],
    system: true,
  },
  // Artist booking
  {
    line: 702,
    entity: "artist_booking",
    from: ["enquiry"],
    to: ["held", "confirmed", "performed", "cancelled"],
    movers: WHO_ACTS,
  },
  {
    line: 703,
    entity: "artist_booking",
    from: ["held"],
    to: ["enquiry", "confirmed", "performed", "cancelled"],
    movers: WHO_ACTS,
  },
  {
    line: 704,
    entity: "artist_booking",
    from: ["confirmed"],
    to: ["enquiry", "held", "performed", "cancelled"],
    movers: WHO_ACTS,
  },
  {
    line: 705,
    entity: "artist_booking",
    from: ["performed"],
    to: ["enquiry", "held", "confirmed", "cancelled"],
    movers: WHO_ACTS,
  },
  {
    line: 706,
    entity: "artist_booking",
    from: ["cancelled"],
    to: ["enquiry", "held", "confirmed", "performed"],
    movers: WHO_ACTS,
  },
  // Production item
  {
    line: 713,
    entity: "production_item",
    from: ["planned"],
    to: ["ordered", "delivered", "installed", "tested", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 714,
    entity: "production_item",
    from: ["ordered"],
    to: ["planned", "delivered", "installed", "tested", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 715,
    entity: "production_item",
    from: ["delivered"],
    to: ["planned", "ordered", "installed", "tested", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 716,
    entity: "production_item",
    from: ["installed"],
    to: ["planned", "ordered", "delivered", "tested", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 717,
    entity: "production_item",
    from: ["tested"],
    to: ["planned", "ordered", "delivered", "installed", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 718,
    entity: "production_item",
    from: ["struck"],
    to: ["planned", "ordered", "delivered", "installed", "tested"],
    movers: WHO_THINGS,
  },
  // Run-of-show cue
  {
    line: 725,
    entity: "run_show_item",
    from: ["pending"],
    to: ["in_progress", "done", "skipped"],
    movers: WHO_CUES,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 726,
    entity: "run_show_item",
    from: ["in_progress"],
    to: ["pending", "done", "skipped"],
    movers: WHO_CUES,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 727,
    entity: "run_show_item",
    from: ["done"],
    to: ["pending", "in_progress", "skipped"],
    movers: WHO_CUES,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 728,
    entity: "run_show_item",
    from: ["skipped"],
    to: ["pending", "in_progress", "done"],
    movers: WHO_CUES,
    actors: { assignee: STAFF_ONLY },
  },
  // Shift
  { line: 735, entity: "staff_assignment", from: ["planned"], to: ["confirmed"], system: true },
  { line: 736, entity: "staff_assignment", from: ["confirmed"], to: ["planned"], system: true },
  {
    line: 737,
    entity: "staff_assignment",
    from: ["planned", "confirmed"],
    to: ["on_duty"],
    movers: WHO_RUNS_IT,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 738,
    entity: "staff_assignment",
    from: ["on_duty"],
    to: ["off_duty"],
    movers: WHO_RUNS_IT,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 739,
    entity: "staff_assignment",
    from: ["on_duty"],
    to: ["confirmed"],
    movers: WHO_RUNS_IT,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 740,
    entity: "staff_assignment",
    from: ["off_duty"],
    to: ["on_duty"],
    movers: WHO_RUNS_IT,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 741,
    entity: "staff_assignment",
    from: ["planned", "confirmed"],
    to: ["cancelled"],
    movers: WHO_RUNS_IT,
  },
  {
    line: 742,
    entity: "staff_assignment",
    from: ["cancelled"],
    to: ["planned"],
    movers: WHO_RUNS_IT,
  },
];
