import { count, days, daysBefore } from "./rules.values";
import type { RuleWords } from "./rules.words";

const months = count("month", "months");

/** How long AMPM keeps what people gave it, before a Super Admin is asked to delete it (D-395). */
export const KEEPING_RULES: readonly RuleWords[] = [
  {
    group: "keeping",
    setting: "retention.periods",
    path: "identityDays",
    name: "A guest’s identity document",
    note: "Counted from the day they leave",
    show: days,
  },
  {
    group: "keeping",
    setting: "retention.periods",
    path: "guestMonths",
    name: "The guests of a wedding",
    note: "Counted from the day it was closed, and never past 12 months after its last day",
    show: months,
  },
  {
    group: "keeping",
    setting: "retention.periods",
    path: "leadMonths",
    name: "A lead that came to nothing",
    note: "Counted from the day it was closed",
    show: months,
  },
  {
    group: "keeping",
    setting: "retention.periods",
    path: "proposeDaysBefore",
    name: "We ask you to say yes",
    note: "In the clean-ups. Nothing goes by itself",
    show: daysBefore,
  },
];
