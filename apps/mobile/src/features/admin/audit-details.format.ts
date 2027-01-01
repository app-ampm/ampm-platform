import {
  capitalised,
  formatAmount,
  formatDay,
  formatMoment,
  internalAmount,
  listInWords,
  rupeesToMinor,
  type AuditEventView,
} from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";

import {
  auditWho,
  changedKeys,
  inWords,
  isSnapshot,
  namedChanges,
  type AuditPeople,
  type Snapshot,
} from "./audit-log.format";

/*
 * One event of the history in words (AHistory's side panel): who, when, what it was before and after, and why. Only what
 * was written down is said, already masked; the record itself, as it was kept, stands on the sheet. No fetching.
 */

/** The details said one under another before the rest are only counted, and the longest of them. */
const MOST_DETAILS = 6;
const LONGEST = 120;
/** A few things of a list are named, more are counted. */
const MOST_NAMED = 3;

/** What stands in a record for a value nobody is to read. */
const MASKED = "[redacted]";

/** Each has a row of its own. */
const REASON = "reason";
const SAID_APART: ReadonlySet<string> = new Set([REASON, "changedFields"]);

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const FINGERPRINT = /^[0-9a-f]{32,}$/i;
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CODE = /^[a-z]+(_[a-z]+)+$/;
/** An amount is kept in rupees, "450000.00", under a name that says it is one. */
const AMOUNT_NAME = /amount$/i;
const RUPEES = /^\d+\.\d{2}$/;

const cut = (text: string): string =>
  text.length > LONGEST ? `${text.slice(0, LONGEST).trimEnd()}…` : text;

/** A written value: a person by name, a moment as a day and a time, a code of two words as words. */
function textWords(text: string, { names }: AuditPeople): string {
  if (text === "") return "nothing";
  if (text === MASKED) return "hidden";
  if (ID.test(text)) return names.get(text) ?? text;
  if (MOMENT.test(text)) return formatMoment(text);
  if (DAY.test(text)) return formatDay(text);
  return CODE.test(text) ? inWords(text) : text;
}

/** A number the machine gave something, which tells a reader nothing; a colleague's stands for their name. */
const isUnreadable = (value: unknown, { names }: AuditPeople): boolean =>
  typeof value === "string" && (ID.test(value) || FINGERPRINT.test(value)) && !names.has(value);

function valueWords(value: unknown, people: AuditPeople): string {
  if (value === null || value === undefined) return "nothing";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "string") return textWords(value, people);
  if (Array.isArray(value)) {
    const isCounted = value.some((each) => isUnreadable(each, people));
    if (isCounted || value.length > MOST_NAMED) return `${value.length} in all`;
    return value.map((each) => valueWords(each, people)).join(", ") || "nothing";
  }
  if (isSnapshot(value)) {
    const inside = Object.entries(value).map(
      ([key, its]) => `${inWords(key)} ${valueWords(its, people)}`,
    );
    return inside.join(", ") || "nothing";
  }
  return String(value);
}

/** "450000.00" as "₹4,50,000"; null for anything that is not an amount. */
function amountWords(key: string, value: unknown): string | null {
  if (typeof value !== "string" || !AMOUNT_NAME.test(key) || !RUPEES.test(value)) return null;
  const minor = rupeesToMinor(value);
  return minor === null ? null : formatAmount(internalAmount(minor));
}

/** A detail by its name: "Status: open", "Assigned user: Priya Rao", "Amount: ₹4,50,000". */
const detailLine = (key: string, value: unknown, people: AuditPeople): string =>
  cut(
    `${capitalised(inWords(key).replace(/ id$/, ""))}: ${amountWords(key, value) ?? valueWords(value, people)}`,
  );

/**
 * Some of a record's details, a line each, and how many more it holds. Null where it holds none of them.
 *
 *   detailLines({ status: "open", hotelId: "018f…" }, ["status", "hotelId"], people);
 *   // "Status: open\n1 more in the record"
 */
function detailLines(
  record: Snapshot,
  keys: readonly string[],
  people: AuditPeople,
): string | null {
  const held = keys.filter((key) => key in record && !SAID_APART.has(key));
  const said = held.filter((key) => !isUnreadable(record[key], people)).slice(0, MOST_DETAILS);
  const more = held.length - said.length;
  const rest = said.length > 0 ? `${more} more in the record` : `${more} in the record`;
  const lines = said.map((key) => detailLine(key, record[key], people));
  return [...lines, ...(more > 0 ? [rest] : [])].join("\n") || null;
}

const isGiven = (value: unknown): boolean => value !== null && value !== undefined && value !== "";

/** The names of all that a record says; a detail it holds nothing for tells a reader nothing on its own. */
const givenKeys = (record: Snapshot): readonly string[] =>
  Object.keys(record).filter((key) => isGiven(record[key]));

/** What was written down: both sides of a change, or all that there is of anything else. */
function recordRows({ before, after }: AuditEventView, people: AuditPeople): readonly FactRow[] {
  const was = isSnapshot(before) ? before : null;
  const is = isSnapshot(after) ? after : null;
  const linesOf = (record: Snapshot, keys: readonly string[] = givenKeys(record)) =>
    detailLines(record, keys, people);
  if (was && is) {
    const keys = changedKeys(was, is);
    return [
      { key: "before", label: "Before", value: linesOf(was, keys) },
      { key: "after", label: "After", value: linesOf(is, keys) },
    ];
  }
  if (was) return [{ key: "before", label: "Before", value: linesOf(was) }];
  if (!is) return [];
  const changed = capitalised(listInWords(namedChanges(is).map(inWords)));
  return [
    { key: "changed", label: "Changed", value: changed || null },
    { key: "details", label: "Details", value: linesOf(is) },
  ];
}

/** Why it was done, where whoever did it had to say so. */
function reasonOf({ after }: AuditEventView): string | null {
  const reason = isSnapshot(after) ? after[REASON] : null;
  if (typeof reason !== "string" || reason === "") return null;
  return CODE.test(reason) ? capitalised(inWords(reason)) : reason;
}

/**
 * One event as facts: who, when, before, after and why; a fact the record does not hold is left out.
 *
 *   <FactRows items={auditFacts(event, people)} isNarrow />
 */
export function auditFacts(event: AuditEventView, people: AuditPeople): readonly FactRow[] {
  return [
    { key: "who", label: "Who", value: auditWho(event, people) },
    { key: "when", label: "When", value: formatMoment(event.occurredAt) },
    ...recordRows(event, people),
    { key: "why", label: "Why", value: reasonOf(event) },
  ].filter(({ value }) => value !== null);
}
