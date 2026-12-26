/** The machines of the menus, the rooms and the wedding day, part of `STATUS_MACHINES`; see `statuses.ts`. */
import { PLAIN, type StatusMachine } from "./status-machine.ts";

export const DAY_MACHINES: Readonly<Record<string, StatusMachine>> = {
  guest_support_request: {
    ...PLAIN,
    heading: "Guest help request",
    terminal: ["closed"],
    statuses: ["open", "resolved", "closed"],
  },
  // Its versions decide where a menu stands too (D-378).
  menu: {
    ...PLAIN,
    heading: "Menu",
    terminal: [],
    statuses: ["draft", "review", "approved", "closed"],
  },
  menu_version: {
    ...PLAIN,
    heading: "Menu version",
    terminal: ["superseded", "withdrawn"],
    statuses: [
      "draft",
      "shared",
      "revision_requested",
      "approved",
      "rejected",
      "superseded",
      "withdrawn",
    ],
  },
  // That rooms went back is read from their numbers, never a status (D-382).
  room_block: {
    ...PLAIN,
    heading: "Room block",
    terminal: [],
    statuses: ["requested", "held", "contracted"],
  },
  // An item of a function's checklist (D-401); the closing list's items follow §5.15 instead.
  readiness_check: {
    ...PLAIN,
    heading: "Readiness check",
    terminal: [],
    statuses: ["pending", "blocked", "done", "not_applicable"],
  },
  // What lets a function go live with that check still open (D-402); "none" is a check nobody asked one for.
  check_exception: {
    ...PLAIN,
    heading: "Exception to a check",
    terminal: [],
    statuses: ["none", "asked", "allowed", "refused", "ended"],
  },
  artist_booking: {
    ...PLAIN,
    heading: "Artist booking",
    terminal: [],
    statuses: ["enquiry", "held", "confirmed", "performed", "cancelled"],
  },
  production_item: {
    ...PLAIN,
    heading: "Production item",
    terminal: [],
    statuses: ["planned", "ordered", "delivered", "installed", "tested", "struck"],
  },
  // A moment of a function's run of show (D-407); its assignee is whoever calls it.
  run_show_item: {
    ...PLAIN,
    heading: "Run-of-show cue",
    terminal: [],
    statuses: ["pending", "in_progress", "done", "skipped"],
    actors: { assignee: ["staff"] },
  },
  // Somebody's time at a wedding (D-409); its assignee is whoever is on it.
  staff_assignment: {
    ...PLAIN,
    heading: "Shift",
    terminal: [],
    statuses: ["planned", "confirmed", "on_duty", "off_duty", "cancelled"],
    actors: { assignee: ["staff"] },
  },
  // Something found at the wedding (D-425).
  lost_and_found_item: {
    ...PLAIN,
    heading: "Lost property",
    terminal: [],
    statuses: ["logged", "claimed", "returned", "disposed"],
  },
  // What a wedding came to (D-426). That it still says the same is worked out, never a status.
  final_account: {
    ...PLAIN,
    heading: "Final account",
    terminal: [],
    statuses: ["draft", "reconciled", "approved"],
  },
};
