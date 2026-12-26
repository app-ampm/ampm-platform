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

/** When a serious incident nobody has goes up to the Super Admins (D-411). */
export const INCIDENT_MINUTES: readonly ConfigEditField[] = [
  {
    path: "criticalMinutes",
    label: "A critical one, in minutes",
    kind: "int",
    min: 1,
    max: 240,
    help: "Danger to people or to the function. Counted from when it reaches us.",
  },
  {
    path: "highMinutes",
    label: "A high one, in minutes",
    kind: "int",
    min: 1,
    max: 240,
    help: "Low and medium ones never go up by themselves.",
  },
];

/** How the roster of a wedding warns (D-409). */
export const ROSTER_LIMIT: readonly ConfigEditField[] = [
  {
    path: "longestDayHours",
    label: "Longest day for one of the team, in hours",
    kind: "int",
    min: 4,
    max: 24,
    help: "Hours worked, without the breaks. The roster warns above it and stops nothing.",
  },
];

/** How long guests' details and old enquiries are kept (D-395): the first two never longer than the guests' page says. */
export const RETENTION_PERIODS: readonly ConfigEditField[] = [
  {
    path: "identityDays",
    label: "Days we keep an identity document",
    kind: "int",
    min: 1,
    max: 30,
    help: "Counted from the day the guest leaves. We tell guests 30, so it can’t be more.",
  },
  {
    path: "guestMonths",
    label: "Months we keep a wedding’s guests",
    kind: "int",
    min: 1,
    max: 12,
    help: "Counted from the wedding’s last day. We tell guests 12, so it can’t be more.",
  },
  {
    path: "leadMonths",
    label: "Months we keep a closed lead",
    kind: "int",
    min: 1,
    max: 60,
    help: "Counted from the day somebody closed it.",
  },
  {
    path: "proposeDaysBefore",
    label: "Days before, when we ask you",
    kind: "int",
    min: 1,
    max: 21,
    help: "Nothing goes without your yes, so this is your time to answer.",
  },
];
