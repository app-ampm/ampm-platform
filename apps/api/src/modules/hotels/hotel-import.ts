import {
  hotelImportEnumValue,
  hotelListEntries,
  isNumberRangeCell,
  parseRupeesCell,
  parseVenueLayoutsCell,
  VENUE_CAPACITY_RANGE_MESSAGE,
  VENUE_LAYOUTS_CELL_MESSAGE,
  type HotelImportTemplate,
} from "@ampm/core";

/*
 * Pure helpers for the staff spreadsheet import (TW-25; AC-35.1; D-181), for every kind. No Nest, no
 * Prisma, so they test in isolation. The file itself is read by common/csv. `headerProblems` holds the file to its kind's
 * fixed headers (core `HOTEL_IMPORT_TEMPLATES`). `buildCandidate` turns one row into a typed object ready
 * for the kind's row schema: a blank cell is left out, which on an update means "leave this unchanged";
 * number, true/false, list, enum, other-layout and money cells are converted as the template says; a value
 * that does not convert falls through as its string, so the schema reports a clear field error, except a
 * capacity range, an unreadable layouts cell and an unreadable amount, which are refused on their column
 * with their own words.
 */

/** A template's cell rules as sets, built once per template. */
interface CellRules {
  readonly known: ReadonlySet<string>;
  readonly required: readonly string[];
  readonly numbers: ReadonlySet<string>;
  readonly booleans: ReadonlySet<string>;
  readonly lists: ReadonlySet<string>;
  readonly enums: ReadonlySet<string>;
  readonly layouts: ReadonlySet<string>;
  readonly capacities: ReadonlySet<string>;
  readonly money: ReadonlySet<string>;
}

const RULES = new WeakMap<HotelImportTemplate, CellRules>();

function rulesOf(template: HotelImportTemplate): CellRules {
  const known = RULES.get(template);
  if (known) return known;
  const rules: CellRules = {
    known: new Set(template.columns),
    required: template.requiredColumns,
    numbers: new Set(template.numberColumns),
    booleans: new Set(template.booleanColumns),
    lists: new Set(template.listColumns),
    enums: new Set(template.enumColumns),
    layouts: new Set(template.layoutColumns),
    capacities: new Set(template.capacityColumns),
    money: new Set(template.moneyColumns),
  };
  RULES.set(template, rules);
  return rules;
}

/** How many headers a refusal names, and how much of each, so a stray file cannot flood it. */
const NAMED_HEADERS_MAX = 10;
const NAMED_HEADER_LENGTH = 60;

const named = (values: readonly (string | number)[]): string =>
  values
    .slice(0, NAMED_HEADERS_MAX)
    .map((value) => String(value).slice(0, NAMED_HEADER_LENGTH))
    .join(", ");

/** The headers that appear more than once, each named once (one pass, however wide the row). */
function repeatedHeaders(headers: readonly string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const header of headers) {
    if (header !== "" && seen.has(header)) repeated.add(header);
    seen.add(header);
  }
  return [...repeated];
}

/**
 * What is wrong with a file's header row, one sentence each, or nothing. The headers are the kind's
 * template's, fixed (D-181): an unknown, blank or repeated header is refused, and the required columns
 * must be there.
 *
 * @example
 * headerProblems(["destinationSlug", "name", "mystery"], HOTEL_IMPORT_TEMPLATES.hotels); // ["Unknown column(s): mystery. …"]
 */
export function headerProblems(
  headers: readonly string[],
  template: HotelImportTemplate,
): string[] {
  const rules = rulesOf(template);
  const blank = headers.flatMap((header, index) => (header === "" ? [index + 1] : []));
  const unknown = headers.filter((header) => header !== "" && !rules.known.has(header));
  const repeated = repeatedHeaders(headers);
  const missing = rules.required.filter((column) => !headers.includes(column));
  const problems: string[] = [];
  if (blank.length > 0) problems.push(`Column(s) ${named(blank)} have no header.`);
  if (unknown.length > 0) {
    problems.push(`Unknown column(s): ${named(unknown)}. Use the template's headers.`);
  }
  if (repeated.length > 0) problems.push(`Column(s) given twice: ${named(repeated)}.`);
  if (missing.length > 0) problems.push(`Missing column(s): ${missing.join(", ")}.`);
  return problems;
}

function coerceBoolean(raw: string): boolean | string {
  const s = raw.toLowerCase();
  if (s === "true" || s === "1" || s === "yes") return true;
  if (s === "false" || s === "0" || s === "no") return false;
  return raw; // a non-boolean value falls through so z.boolean() reports it
}

/** One cell as its column's value (undefined when a list cell holds no entries), or why it is refused. */
type CellRead = { readonly value: unknown } | { readonly problem: string };

/** A number cell: a capacity takes one number, so a range there is refused with its own words. */
function numberCell(column: string, raw: string, rules: CellRules): CellRead {
  if (rules.capacities.has(column) && isNumberRangeCell(raw)) {
    return { problem: VENUE_CAPACITY_RANGE_MESSAGE };
  }
  const num = Number(raw);
  return { value: Number.isNaN(num) ? raw : num };
}

/**
 * A money cell: rupees as a number, as whole paise in the wire money shape (core `parseRupeesCell`), so a
 * stored preview's row parses again the same; a currency marker or a range is refused with its own words.
 */
function moneyCell(raw: string): CellRead {
  const read = parseRupeesCell(raw);
  return "problem" in read ? read : { value: read.money };
}

/** A list cell's entries, or undefined when it holds none. */
const entriesOrUndefined = <T>(entries: readonly T[]): readonly T[] | undefined =>
  entries.length > 0 ? entries : undefined;

/**
 * One non-blank cell as its column's type. A list cell's entries are split at each "|" and line break
 * (core `hotelListEntries`), the rule the staff editor's one-per-line lists share; an enum cell is read in
 * any case with spaces and hyphens as underscores (`hotelImportEnumValue`); an other-layouts cell is
 * `Name: max | Name: min-max` (`parseVenueLayoutsCell`); a money cell is rupees (`parseRupeesCell`).
 */
function cellValue(column: string, raw: string, rules: CellRules): CellRead {
  if (rules.money.has(column)) return moneyCell(raw);
  if (rules.numbers.has(column)) return numberCell(column, raw, rules);
  if (rules.booleans.has(column)) return { value: coerceBoolean(raw) };
  if (rules.enums.has(column)) return { value: hotelImportEnumValue(raw) };
  if (rules.lists.has(column)) return { value: entriesOrUndefined(hotelListEntries(raw)) };
  if (rules.layouts.has(column)) {
    const layouts = parseVenueLayoutsCell(raw);
    return layouts === null
      ? { problem: VENUE_LAYOUTS_CELL_MESSAGE }
      : { value: entriesOrUndefined(layouts) };
  }
  return { value: raw };
}

/** One row as typed cells, and the cells refused before the schema reads them, by column. */
export interface CandidateRow {
  readonly values: Record<string, unknown>;
  readonly problems: readonly { readonly field: string; readonly message: string }[];
}

/**
 * One row as the object its kind's row schema checks, and the cells refused on the way (a capacity range,
 * an unreadable layouts cell), which are left out of the object. A blank cell is left out too (on an
 * update the column stays as it is; a blank never clears). The headers have passed `headerProblems`.
 *
 * @example
 * buildCandidate(["destinationSlug", "name", "cuisines"], ["udaipur", "X", "Indian | Italian"], HOTEL_IMPORT_TEMPLATES.hotels);
 * // { values: { destinationSlug: "udaipur", name: "X", cuisines: ["Indian", "Italian"] }, problems: [] }
 */
export function buildCandidate(
  headers: readonly string[],
  cells: readonly string[],
  template: HotelImportTemplate,
): CandidateRow {
  const rules = rulesOf(template);
  const values: Record<string, unknown> = {};
  const problems: { field: string; message: string }[] = [];
  headers.forEach((header, index) => {
    const raw = (cells[index] ?? "").trim();
    if (raw === "") return;
    const read = cellValue(header, raw, rules);
    if ("problem" in read) problems.push({ field: header, message: read.problem });
    else if (read.value !== undefined) values[header] = read.value;
  });
  return { values, problems };
}

/**
 * Lowercase a name into a slug (`The Lake Pavilion` → `the-lake-pavilion`); matches the `slug` contract.
 * The name is composed (NFC) first. An accented letter drops out of a slug, but spelt as a letter and a
 * combining accent it would leave the letter behind (`caf` against `cafe`), so the staff hotel and
 * destination creates, which take the name as it arrived, and the import, which reads its file composed,
 * would otherwise make two slugs of one name.
 */
export function slugify(value: string): string {
  return value
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Title-case a slug into a display name when an import creates a destination without one (`goa` → `Goa`). */
export function titleCaseSlug(value: string): string {
  return value
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
