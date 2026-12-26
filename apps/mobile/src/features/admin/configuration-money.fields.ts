import type { ConfigEditField } from "./configuration-field";

/*
 * The fields of the settings that are about a wedding's money (D-325 to D-327): what a family reads, pays into and is
 * reminded of, and how far a change goes before others look again.
 */

export const PAYMENT_REMINDERS: readonly ConfigEditField[] = [
  {
    path: "remindDaysBefore",
    label: "We remind a family to pay, days before",
    kind: "int",
    min: 0,
    max: 30,
    help: "Only of an invoice you sent. 0 sends no reminder before the day.",
  },
  {
    path: "remindLateEveryDays",
    label: "Once it’s late, days between reminders",
    kind: "int",
    min: 1,
    max: 60,
    help: "The first goes out the day after it was due.",
  },
  {
    path: "remindLateTimes",
    label: "How many reminders once it’s late",
    kind: "int",
    min: 0,
    max: 10,
    help: "0 sends none. You can still press Remind yourself.",
  },
];

const ALL_FOUR = "Fill this in, or leave all four empty";

/** All four or none: half an account is worse than none. */
export const BANK_DETAILS: readonly ConfigEditField[] = [
  {
    path: "accountName",
    label: "Name on the account",
    kind: "text",
    maxLength: 120,
    invalid: ALL_FOUR,
  },
  { path: "bankName", label: "Bank", kind: "text", maxLength: 120, invalid: ALL_FOUR },
  {
    path: "accountNumber",
    label: "Account number",
    kind: "text",
    maxLength: 30,
    invalid: "Enter the 9 to 18 digits of the account",
  },
  {
    path: "ifsc",
    label: "IFSC",
    kind: "text",
    maxLength: 20,
    invalid: "Enter the 11 letters and digits, such as ABCD0123456",
    help: "Check all four against a bank letter: a family’s money goes where this says.",
  },
];

/** Who approves what a wedding came to (D-426). */
export const FINAL_ACCOUNT: readonly ConfigEditField[] = [
  {
    path: "secondPerson",
    label: "Somebody else approves a final account",
    kind: "boolean",
    help: "Switch it off while one person does all of Finance. A Super Admin can always approve one.",
  },
];

export const FAMILY_BUDGET_VIEW: readonly ConfigEditField[] = [
  {
    path: "showsPlanned",
    label: "Families see what you plan",
    kind: "boolean",
    help: "Off, they see an amount once you ask them to approve it.",
  },
];

/** How far a change goes before those it touches look again, and before only a Super Admin decides it (R18). */
export const LARGE_CHANGES: readonly ConfigEditField[] = [
  {
    path: "linePercent",
    label: "A line of the budget moves by, in percent",
    kind: "int",
    min: 1,
    max: 100,
    help: "Of what the family agreed to. From here, everyone it touches is asked to look again.",
  },
  {
    path: "totalPercent",
    label: "Or the whole budget moves by, in percent",
    kind: "int",
    min: 1,
    max: 100,
    help: "Several small changes count together. A new date or place always counts.",
  },
  {
    path: "seniorPercent",
    label: "A Super Admin decides above, in percent",
    kind: "int",
    min: 1,
    max: 100,
    help: "Of the whole budget. The Project Manager decides up to here.",
  },
  {
    path: "reviewDays",
    label: "Each of them has this long to look, in days",
    kind: "int",
    min: 0,
    max: 30,
    help: "0 asks for it the same day.",
  },
];

/** How much of a wedding's price AMPM means to keep, which the report on margins measures by (TW-83, D-342). */
export const MARGIN_TARGET: readonly ConfigEditField[] = [
  {
    path: "percent",
    label: "What we mean to keep of a wedding, in percent",
    kind: "int",
    min: 0,
    max: 100,
    help: "Of what the family approved. The report says which weddings leave less. 0 sets no target.",
  },
];
