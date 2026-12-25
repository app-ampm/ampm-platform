import type { ConfigEditField } from "./configuration-field";

/* The fields of the settings that are about a wedding's guests (D-375): how a home that stays quiet is asked again, and the
 * rooms held for them. */

export const GUEST_REMINDERS: readonly ConfigEditField[] = [
  {
    path: "everyDays",
    label: "Days before a reminder",
    kind: "int",
    min: 1,
    max: 60,
    help: "Counted from the invitation, and then from each reminder.",
  },
  {
    path: "times",
    label: "How many reminders",
    kind: "int",
    min: 0,
    max: 5,
    help: "0 sends none, for any wedding.",
  },
  {
    path: "callAfterDays",
    label: "Days from the last reminder to a call",
    kind: "int",
    min: 0,
    max: 30,
    help: "Then the home is on the RSVP team’s list to call.",
  },
];

/** How early the team hears that rooms go back to a hotel (D-382). */
export const ROOM_RELEASE: readonly ConfigEditField[] = [
  {
    path: "remindDaysBefore",
    label: "Tell us rooms go back, in days before",
    kind: "int",
    min: 1,
    max: 60,
    help: "Counted back from the day a hotel takes back rooms nobody needs.",
  },
];
