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

/** How long a family reads its wedding after it closed (D-427). */
export const FAMILY_READS: readonly ConfigEditField[] = [
  {
    path: "readMonths",
    label: "A family reads its closed wedding for, in months",
    kind: "int",
    min: 1,
    max: 24,
    help: "It counts for the next wedding that is closed. One that is closed keeps the day its family was told.",
  },
  {
    path: "remindDays",
    label: "Tell the family so many days before their last day",
    kind: "int",
    min: 1,
    max: 28,
    help: "Each of them hears it once, so that they download what they want to keep.",
  },
  {
    path: "againDays",
    label: "When you let a family read it again, for how many days",
    kind: "int",
    min: 7,
    max: 90,
    help: "Counted from the day you let them.",
  },
];

/** What a phone keeps of a wedding for when there is no signal (D-412). */
export const PHONE_DAYS: readonly ConfigEditField[] = [
  {
    path: "daysBefore",
    label: "Days before a wedding, when a phone starts to keep it",
    kind: "int",
    min: 0,
    max: 30,
    help: "Only the weddings somebody is on the team of, and only what their role reads.",
  },
  {
    path: "daysAfter",
    label: "Days after its last day, when it goes from the phone",
    kind: "int",
    min: 0,
    max: 14,
  },
  {
    path: "closesAfterHours",
    label: "Hours without a word from AMPM, when it can’t be read any more",
    kind: "int",
    min: 12,
    max: 168,
    help: "A phone that is lost says nothing to AMPM. Updates still waiting on it are kept.",
  },
  {
    path: "signInHours",
    label: "Hours somebody of the team stays signed in on the phone app",
    kind: "int",
    min: 12,
    max: 72,
    help: "While they use it: after 12 hours without, they sign in again. In a browser it is always 12. A change counts from the next sign-in on.",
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
    help: "Counted from the day the wedding is closed. We tell guests that everything is gone 12 months after the wedding, so it never goes past that.",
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
