import {
  HOTEL_IMPORT_MAX_BYTES,
  HOTEL_IMPORT_TEMPLATES,
  capitalised,
  countWord,
  csvText,
  figureText,
  listInWords,
  type HotelImportKind,
  type HotelImportResult,
  type HotelImportRowError,
  type HotelImportRowOutcome,
  type HotelImportRowReport,
} from "@ampm/core";

import type { PageFigure } from "@/components/page-figures";

import { IMPORT_KIND_COPY, kindCount } from "./hotel-import.kinds";
import { rateRowNames } from "./hotel-import.rates";
import { MAX_SIZE_TEXT } from "./hotel-import.rules";

/*
 * Presentation helpers for the staff CSV import (TW-25; D-181), for each kind it imports. A kind's
 * template columns come from core, the lists the server reads, so the template, the help and the server
 * never drift. Also what a result says (a check saves nothing), how its rows are named (with the room's or
 * venue's name, or the rate's season and line), and the CSV text of the template; the per-row report is `hotel-import.report.ts`. A result names its own kind. No fetching, no file
 * handling (`../admin/download-csv`).
 */

/**
 * A kind's columns as the help lists them: spaced, so the long list wraps on a phone.
 *
 * @example
 * importColumnsHint("rooms"); // "hotelSlug, name, roomCount, unitType, …"
 */
export function importColumnsHint(kind: HotelImportKind): string {
  return HOTEL_IMPORT_TEMPLATES[kind].columns.join(", ");
}

/** How many ready rows and how many to fix the page lists; the downloaded list has them all. */
export const IMPORT_ROWS_SHOWN = 20;

/**
 * The byte-order mark that tells Excel a CSV is UTF-8, so it opens the template, and saves it again, as
 * CSV UTF-8 rather than in the system code page, which writes ₹ or an Indic name as "?". The server and
 * a browser reading the file both drop it.
 */
const UTF8_BOM = "\uFEFF";

/**
 * A kind's template: the header row alone, so no example row can be imported by mistake, marked as
 * UTF-8.
 *
 * @example
 * importTemplateCsv("hotels"); // "\uFEFFdestinationSlug,destinationName,slug,name,…"
 */
export function importTemplateCsv(kind: HotelImportKind): string {
  return `${UTF8_BOM}${csvText([HOTEL_IMPORT_TEMPLATES[kind].columns])}`;
}

/** The size of the text as the upload sends it, UTF-8. */
export function utf8Length(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code < 0x10000) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

/** Whether the file is over the server's 5 MB cap, so it is refused before it is sent. */
export function isOverImportLimit(text: string): boolean {
  return utf8Length(text) > HOTEL_IMPORT_MAX_BYTES;
}

/** What the screen says when the chosen file is over the cap, so it was not read. */
export function oversizeFileNotice(fileName: string): string {
  return `${fileName} is over ${MAX_SIZE_TEXT}: split it into smaller files`;
}

/** Why the file cannot be checked as it is (nothing there, or over the cap), or null when it can. */
export function importInputProblem(csv: string): string | null {
  if (csv.trim().length === 0) return "Choose a file, or paste its rows, first";
  if (isOverImportLimit(csv)) return `This is over ${MAX_SIZE_TEXT}: split it into smaller files`;
  return null;
}

/** A count with its noun, singular for one: "1 row", "3 new places". */
function counted(count: number, noun: string): string {
  return `${figureText(count)} ${noun}${count === 1 ? "" : "s"}`;
}

/** The page's title for a kind: "Import hotels". */
export function importTitle(kind: HotelImportKind | null): string {
  return kind === null ? "Import" : `Import ${IMPORT_KIND_COPY[kind].label.toLowerCase()}`;
}

export const IMPORT_STEPS = [
  { key: "file", label: "Choose a file" },
  { key: "check", label: "Check it" },
  { key: "add", label: "Add them" },
] as const;

/**
 * Which step the import stands at: 0 without a file, 1 with one still to check, 2 once checked, 3 when it
 * has been added.
 */
export function importStep(state: {
  readonly hasFile: boolean;
  readonly result: Pick<HotelImportResult, "dryRun"> | null;
  readonly isStale: boolean;
}): number {
  if (!state.hasFile) return 0;
  if (state.result === null || state.isStale) return 1;
  return state.result.dryRun ? 2 : 3;
}

/**
 * The new places and photos a check found besides its rows: "1 new place and 2 photos", or null. Adding
 * creates each place active, so a typing slip in a web address shows here first.
 */
function extrasText(result: HotelImportResult): string | null {
  const extras = [
    result.destinationsCreated > 0 ? counted(result.destinationsCreated, "new place") : null,
    result.mediaRegistered > 0 ? counted(result.mediaRegistered, "photo") : null,
  ].filter((text): text is string => text !== null);
  return extras.length > 0 ? listInWords(extras) : null;
}

/**
 * The note a check's toast carries when adding the rows would also create places, or null.
 *
 * @example
 * dryRunDestinationsNote(result); // "It also adds 1 new place."
 */
export function dryRunDestinationsNote(result: HotelImportResult): string | null {
  if (!result.dryRun || result.destinationsCreated === 0) return null;
  return `It also adds ${counted(result.destinationsCreated, "new place")}.`;
}

/** Whether the result carries rows that need a look. */
export function hasRejections(result: HotelImportResult): boolean {
  return result.rejected.length > 0;
}

/** The rows that add or update a record, in file order. */
export function changingRows(result: HotelImportResult): HotelImportRowReport[] {
  return result.rows
    .filter((row) => row.outcome === "create" || row.outcome === "update")
    .sort((a, b) => a.line - b.line);
}

/**
 * Whether a check found anything to write, so Add is worth pressing: a row to create or update, or a photo
 * to register (a hotels row whose cells all match still adds its photo).
 */
export function hasChanges(result: HotelImportResult): boolean {
  return result.created + result.updated + result.mediaRegistered > 0;
}

/** What a check found, or an import did, in figures (AImport): new, changed, the same as ours, with a problem. */
export function importFigures(result: HotelImportResult): PageFigure[] {
  const { created, updated, unchanged, rejected, kind } = result;
  const [one, many] = IMPORT_KIND_COPY[kind].noun;
  return [
    { key: "new", value: figureText(created), note: `New ${created === 1 ? one : many}` },
    { key: "changed", value: figureText(updated), note: "Changed" },
    ...(unchanged > 0
      ? [{ key: "same", value: figureText(unchanged), note: "The same as ours" }]
      : []),
    {
      key: "problem",
      value: figureText(rejected.length),
      note: "With a problem",
      isLate: rejected.length > 0,
    },
  ];
}

/** "44 rows are ready", "One row is ready", "Nothing new in 48 rows". */
export function checkedTitle(result: HotelImportResult): string {
  const ready = result.created + result.updated;
  if (ready > 0) {
    return `${capitalised(countWord(ready))} ${ready === 1 ? "row is" : "rows are"} ready`;
  }
  const photos = result.mediaRegistered;
  if (photos > 0) return `${counted(photos, "photo")} ${photos === 1 ? "is" : "are"} ready`;
  if (hasRejections(result)) return "No row is ready yet";
  return `Nothing new in ${counted(result.totalRows, "row")}`;
}

/**
 * Under a check's title: what to do about the rows with a problem, what else comes with the ready ones, and that
 * nothing is saved yet.
 *
 * @example
 * checkedNote(result);
 * // "Fix the other two in your spreadsheet, then check the file again. Nothing is added until you say so."
 */
export function checkedNote(result: HotelImportResult): string {
  const toFix = result.rejected.length;
  const others = toFix === 1 ? "other one" : `other ${countWord(toFix)}`;
  const which = result.created + result.updated > 0 ? `the ${others}` : toFix === 1 ? "it" : "them";
  const extras = extrasText(result);
  return [
    toFix > 0 ? `Fix ${which} in your spreadsheet, then check the file again.` : null,
    extras ? `It also adds ${extras}.` : null,
    hasChanges(result) ? "Nothing is added until you say so." : null,
    toFix === 0 && !hasChanges(result) ? "Every row is the same as ours." : null,
  ]
    .filter((sentence) => sentence !== null)
    .join(" ");
}

/** The button that saves the checked rows: "Add 42 rows", "Update the row". */
export function addLabel(result: HotelImportResult): string {
  const { created, updated } = result;
  const ready = created + updated;
  if (ready === 0) return `Add ${counted(result.mediaRegistered, "photo")}`;
  const verb = updated === 0 ? "Add" : created === 0 ? "Update" : "Save";
  return ready === 1 ? `${verb} the row` : `${verb} ${counted(ready, "row")}`;
}

/**
 * What an import saved: "42 hotels added", "40 added, 2 updated"; "Nothing was added" when every row was
 * the same or needed a look.
 */
export function importedTitle(result: HotelImportResult): string {
  if (!result.applied) return "Nothing was added";
  const { created, updated, kind } = result;
  if (created > 0 && updated > 0) {
    return `${kindCount(kind, created)} added, ${figureText(updated)} updated`;
  }
  if (created > 0) return `${kindCount(kind, created)} added`;
  if (updated > 0) return `${kindCount(kind, updated)} updated`;
  return `${counted(result.mediaRegistered, "photo")} added`;
}

/** Under what an import saved: the rows left as they were, the refused ones, and what came with them. */
export function importedNote(result: HotelImportResult): string | null {
  const same = result.unchanged;
  const toFix = result.rejected.length;
  const extras = result.applied && result.created + result.updated > 0 ? extrasText(result) : null;
  const sentences = [
    same > 0 ? `${figureText(same)} ${same === 1 ? "was" : "were"} the same as ours.` : null,
    toFix > 0 ? `${figureText(toFix)} still ${toFix === 1 ? "needs" : "need"} a look.` : null,
    extras ? `With ${extras}.` : null,
  ].filter((sentence) => sentence !== null);
  return sentences.length > 0 ? sentences.join(" ") : null;
}

/** A headline for the rows that change something: "Three venues ready", or null when none would. */
export function changingHeadline(result: HotelImportResult): string | null {
  const count = changingRows(result).length;
  if (count === 0) return null;
  const [one, many] = IMPORT_KIND_COPY[result.kind].noun;
  const what = `${capitalised(countWord(count))} ${count === 1 ? one : many}`;
  return result.dryRun ? `${what} ready` : `${what} saved`;
}

/** What a row does, in a word: "New hotel", "Update", "Same as ours", "Needs a look". */
export function outcomeLabel(kind: HotelImportKind, outcome: HotelImportRowOutcome): string {
  if (outcome === "create") return IMPORT_KIND_COPY[kind].createLabel;
  if (outcome === "update") return "Update";
  return outcome === "unchanged" ? "Same as ours" : "Needs a look";
}

/** The names a kind's row shows after its hotel: none for a hotel, a room's or venue's, a rate's. */
function rowNames(row: HotelImportRowReport, kind: HotelImportKind): string[] {
  if (kind === "hotels") return [];
  if (kind === "rates") return rateRowNames(row);
  return row.name ? [row.name] : [];
}

/**
 * How a row is named: the room or venue it is about, or the rate's season, type and room, with its hotel's
 * web address under it; a hotel's row by its name, or its address alone.
 *
 * @example
 * importRowName(row, "venues"); // { name: "Lawn", hotel: "synthetic-lake-hotel" }
 */
export function importRowName(
  row: HotelImportRowReport | undefined,
  kind: HotelImportKind,
): { readonly name: string; readonly hotel: string | null } {
  if (!row) return { name: "Not read", hotel: null };
  const own = kind === "hotels" ? [row.name ?? ""] : rowNames(row, kind);
  const name = own.filter((part) => part !== "").join(", ");
  if (name === "") return { name: row.slug ?? "Not read", hotel: null };
  return { name, hotel: row.slug };
}

/**
 * A rejected row's problems, one a line, each after the column it is in; one about the row as a whole
 * stands alone.
 *
 * @example
 * rowProblems(row); // ["website: Write the full web address, starting with https://"]
 */
export function rowProblems(row: HotelImportRowError): string[] {
  return row.errors.map(({ field, message }) => {
    const [column = field] = field.split("."); // an entry of a list is "facilities.1"
    return column === "row" ? message : `${column}: ${message}`;
  });
}

/** "12 more in the list you can download", under a capped table; null when every row shows. */
export function moreRowsText(total: number): string | null {
  const hidden = total - IMPORT_ROWS_SHOWN;
  return hidden > 0 ? `${figureText(hidden)} more in the list you can download` : null;
}
