import { listInWords } from "@ampm/core";

/*
 * How the rules page says a stored value (Admin-Rules): "12 hours", "7 days before", "4 services". Each
 * takes the value as it was stored, whatever it is, and answers in words. No fetching.
 */

export const NOT_SET = "Not set";

/** "1 hotel", "3 places", for a count; anything else is not set. */
export function count(one: string, many: string, after = "") {
  return (value: unknown): string =>
    typeof value === "number" ? `${value} ${value === 1 ? one : many}${after}` : NOT_SET;
}

export const days = count("day", "days");
export const daysBefore = count("day", "days", " before");
/** A reminder or a grouping that 0 turns off: "Never", or the value as `show` says it. */
export function neverAtZero(show: (value: unknown) => string) {
  return (value: unknown): string => (value === 0 ? "Never" : show(value));
}
/** A target that 0 leaves unset: "Not set", or the value as `show` says it. */
export function noneAtZero(show: (value: unknown) => string) {
  return (value: unknown): string => (value === 0 ? NOT_SET : show(value));
}
export const percent = (value: unknown): string =>
  typeof value === "number" ? `${value}%` : NOT_SET;
export const yesNo = (value: unknown): string => (value === true ? "Yes" : "No");
export const text = (value: unknown): string =>
  typeof value === "string" && value.length > 0 ? value : NOT_SET;

/** An account by its last four digits, which is enough to know it by: "The account ending 0123". */
export const accountEnding = (value: unknown): string =>
  typeof value === "string" && value.length > 4 ? `The account ending ${value.slice(-4)}` : NOT_SET;

/** How many a list holds: "4 services". */
export function howMany(one: string, many: string) {
  return (value: unknown): string => count(one, many)(Array.isArray(value) ? value.length : 0);
}

const HOUR = 60;
const DAY = 24 * HOUR;

/** Minutes in the largest whole unit: "12 hours", "30 days", "45 minutes". */
export function duration(value: unknown): string {
  if (typeof value !== "number") return NOT_SET;
  if (value % DAY === 0) return days(value / DAY);
  if (value % HOUR === 0) return count("hour", "hours")(value / HOUR);
  return count("minute", "minutes")(value);
}

const MEGABYTE = 1024 * 1024;

export function megabytes(value: unknown): string {
  return typeof value === "number" ? `${Math.round(value / MEGABYTE)} MB` : NOT_SET;
}

/** So many in a day: "300 a day". */
export const aDay = (value: unknown): string =>
  typeof value === "number" ? `${value} a day` : NOT_SET;

const FORM_MODE: Readonly<Record<string, string>> = {
  off: "Off",
  test_only: "Only in tests",
  on: "On",
};

/** Whether hotels can use the information form. */
export const formMode = (value: unknown): string =>
  typeof value === "string" ? (FORM_MODE[value] ?? value) : NOT_SET;

const CHANNEL_WORDS: readonly (readonly [string, string])[] = [
  ["inApp", "in the app"],
  ["email", "email"],
  ["sms", "text message"],
  ["whatsapp", "WhatsApp"],
  ["push", "phone alert"],
];

export function asRecord(value: unknown): Readonly<Record<string, unknown>> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function capitalised(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The ways that are on, of the whole setting: "In the app and email". */
export function channelsOn(value: unknown): string {
  const stored = asRecord(value);
  const on = CHANNEL_WORDS.filter(([key]) => stored[key] === true).map(([, words]) => words);
  return on.length > 0 ? capitalised(listInWords(on)) : "None";
}

/** The switches that are on, of the whole setting. */
export function switchesOn(value: unknown): string {
  const on = Object.values(asRecord(value)).filter((flag) => flag === true).length;
  return on > 0 ? `${on} on` : "None on";
}
