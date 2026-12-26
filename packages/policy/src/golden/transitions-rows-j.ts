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
    line: 688,
    entity: "readiness_check",
    from: ["pending", "blocked"],
    to: ["done"],
    movers: WHO_CHECK,
  },
  { line: 689, entity: "readiness_check", from: ["pending"], to: ["blocked"], movers: WHO_CHECK },
  {
    line: 690,
    entity: "readiness_check",
    from: ["blocked", "done"],
    to: ["pending"],
    movers: WHO_CHECK,
  },
  {
    line: 691,
    entity: "readiness_check",
    from: ["pending", "blocked", "done"],
    to: ["not_applicable"],
    movers: WHO_RUNS_IT,
  },
  {
    line: 692,
    entity: "readiness_check",
    from: ["not_applicable"],
    to: ["pending"],
    movers: WHO_RUNS_IT,
  },
  // Exception to a check
  {
    line: 699,
    entity: "check_exception",
    from: ["none", "refused", "ended"],
    to: ["asked"],
    movers: WHO_CHECK,
  },
  { line: 700, entity: "check_exception", from: ["asked"], to: ["none"], movers: WHO_CHECK },
  {
    line: 701,
    entity: "check_exception",
    from: ["asked"],
    to: ["allowed", "refused"],
    movers: ["SA"],
  },
  {
    line: 702,
    entity: "check_exception",
    from: ["allowed"],
    to: ["ended"],
    movers: ["SA"],
    system: true,
  },
  {
    line: 703,
    entity: "check_exception",
    from: ["allowed", "refused", "ended"],
    to: ["none"],
    system: true,
  },
  // Artist booking
  {
    line: 710,
    entity: "artist_booking",
    from: ["enquiry"],
    to: ["held", "confirmed", "performed", "cancelled"],
    movers: WHO_ACTS,
  },
  {
    line: 711,
    entity: "artist_booking",
    from: ["held"],
    to: ["enquiry", "confirmed", "performed", "cancelled"],
    movers: WHO_ACTS,
  },
  {
    line: 712,
    entity: "artist_booking",
    from: ["confirmed"],
    to: ["enquiry", "held", "performed", "cancelled"],
    movers: WHO_ACTS,
  },
  {
    line: 713,
    entity: "artist_booking",
    from: ["performed"],
    to: ["enquiry", "held", "confirmed", "cancelled"],
    movers: WHO_ACTS,
  },
  {
    line: 714,
    entity: "artist_booking",
    from: ["cancelled"],
    to: ["enquiry", "held", "confirmed", "performed"],
    movers: WHO_ACTS,
  },
  // Production item
  {
    line: 721,
    entity: "production_item",
    from: ["planned"],
    to: ["ordered", "delivered", "installed", "tested", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 722,
    entity: "production_item",
    from: ["ordered"],
    to: ["planned", "delivered", "installed", "tested", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 723,
    entity: "production_item",
    from: ["delivered"],
    to: ["planned", "ordered", "installed", "tested", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 724,
    entity: "production_item",
    from: ["installed"],
    to: ["planned", "ordered", "delivered", "tested", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 725,
    entity: "production_item",
    from: ["tested"],
    to: ["planned", "ordered", "delivered", "installed", "struck"],
    movers: WHO_THINGS,
  },
  {
    line: 726,
    entity: "production_item",
    from: ["struck"],
    to: ["planned", "ordered", "delivered", "installed", "tested"],
    movers: WHO_THINGS,
  },
  // Run-of-show cue
  {
    line: 733,
    entity: "run_show_item",
    from: ["pending"],
    to: ["in_progress", "done", "skipped"],
    movers: WHO_CUES,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 734,
    entity: "run_show_item",
    from: ["in_progress"],
    to: ["pending", "done", "skipped"],
    movers: WHO_CUES,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 735,
    entity: "run_show_item",
    from: ["done"],
    to: ["pending", "in_progress", "skipped"],
    movers: WHO_CUES,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 736,
    entity: "run_show_item",
    from: ["skipped"],
    to: ["pending", "in_progress", "done"],
    movers: WHO_CUES,
    actors: { assignee: STAFF_ONLY },
  },
  // Shift
  { line: 743, entity: "staff_assignment", from: ["planned"], to: ["confirmed"], system: true },
  { line: 744, entity: "staff_assignment", from: ["confirmed"], to: ["planned"], system: true },
  {
    line: 745,
    entity: "staff_assignment",
    from: ["planned", "confirmed"],
    to: ["on_duty"],
    movers: WHO_RUNS_IT,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 746,
    entity: "staff_assignment",
    from: ["on_duty"],
    to: ["off_duty"],
    movers: WHO_RUNS_IT,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 747,
    entity: "staff_assignment",
    from: ["on_duty"],
    to: ["confirmed"],
    movers: WHO_RUNS_IT,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 748,
    entity: "staff_assignment",
    from: ["off_duty"],
    to: ["on_duty"],
    movers: WHO_RUNS_IT,
    actors: { assignee: STAFF_ONLY },
  },
  {
    line: 749,
    entity: "staff_assignment",
    from: ["planned", "confirmed"],
    to: ["cancelled"],
    movers: WHO_RUNS_IT,
  },
  {
    line: 750,
    entity: "staff_assignment",
    from: ["cancelled"],
    to: ["planned"],
    movers: WHO_RUNS_IT,
  },
];
