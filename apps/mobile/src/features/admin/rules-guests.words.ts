import { count, days, daysBefore, howMany, neverAtZero } from "./rules.values";
import type { RuleWords } from "./rules.words";

/* The rules page's words for what is set about a wedding's guests and its day. */

export const GUEST_RULES: readonly RuleWords[] = [
  {
    group: "guests",
    setting: "guests.tiers",
    path: "options",
    name: "Groups of guests",
    note: "What a wedding’s households are sorted into",
    show: howMany("group", "groups"),
  },
  {
    group: "guests",
    setting: "guests.reminders",
    path: "everyDays",
    name: "A home that hasn’t answered is reminded after",
    note: "Counted from its invitation, then from each reminder",
    show: days,
  },
  {
    group: "guests",
    setting: "guests.reminders",
    path: "times",
    name: "Reminders before somebody calls",
    note: "Only for a wedding whose reminders are switched on",
    show: neverAtZero(count("reminder", "reminders")),
  },
  {
    group: "guests",
    setting: "guests.reminders",
    path: "callAfterDays",
    name: "We call a home that stays quiet after",
    note: "Counted from its last reminder",
    show: days,
  },
  {
    group: "guests",
    setting: "rooms.release",
    path: "remindDaysBefore",
    name: "We’re told that rooms go back to a hotel",
    note: "Whoever runs the wedding and the Hotel team, once for each day they go back on",
    show: daysBefore,
  },
];

export const DAY_RULES: readonly RuleWords[] = [
  {
    group: "day",
    setting: "wedding_day.roster",
    path: "longestDayHours",
    name: "A day is long for one of the team above",
    note: "Hours worked, without the breaks. The roster warns and stops nothing",
    show: count("hour", "hours"),
  },
  {
    group: "day",
    setting: "wedding_day.incidents",
    path: "criticalMinutes",
    name: "A critical incident nobody has goes up after",
    note: "Every Super Admin is told",
    show: count("minute", "minutes"),
  },
  {
    group: "day",
    setting: "wedding_day.incidents",
    path: "highMinutes",
    name: "A high incident nobody has goes up after",
    note: "Every Super Admin is told. Low and medium ones stay with the wedding’s team",
    show: count("minute", "minutes"),
  },
  {
    group: "day",
    setting: "wedding_day.phone",
    path: "daysBefore",
    name: "Phones keep a wedding for when there is no signal",
    note: "For its own team, and only what their role reads",
    show: daysBefore,
  },
  {
    group: "day",
    setting: "wedding_day.phone",
    path: "daysAfter",
    name: "It goes from the phones after",
    note: "Counted from the wedding’s last day",
    show: count("day", "days"),
  },
  {
    group: "day",
    setting: "wedding_day.phone",
    path: "closesAfterHours",
    name: "A phone that hears nothing from AMPM closes after",
    note: "What it keeps can’t be read until it does",
    show: count("hour", "hours"),
  },
  {
    group: "day",
    setting: "wedding_day.phone",
    path: "signInHours",
    name: "The team stays signed in on the phone app for",
    note: "While they use it. After 12 hours without, or in a browser after 12 hours, they sign in again",
    show: count("hour", "hours"),
  },
  {
    group: "day",
    setting: "wedding_day.closing",
    path: "readMonths",
    name: "A family reads its closed wedding for",
    note: "Counted from the day it is closed. Nothing is deleted when they are over",
    show: count("month", "months"),
  },
];
