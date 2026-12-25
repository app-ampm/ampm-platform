import {
  errors,
  GUEST_IMPORT_MAX_COLUMNS,
  GUEST_IMPORT_MAX_ROWS,
  type GuestImportColumnKind,
} from "@ampm/core";

import { decodeCsv, isBlankRow, parseCsv } from "../../../common/csv/read-csv.js";
import { uploadRefusal } from "../../../common/upload-refusal.js";
import { inspectContent } from "../../documents/content/inspect-content.js";
import { ContentRefusal } from "../../documents/content/refusal.js";
import { sniffFamily } from "../../documents/content/sniff.js";
import { readXlsxValues } from "../../documents/content/xlsx-values.js";
import { emailOf, phoneOf } from "./import-cells.js";
import { kindOfColumn, plainHeader } from "./import-columns.js";
import { withoutAadhaar } from "./import-identity.js";

/*
 * Reads a family's list, an Excel file or a CSV, into one table (D-360): the columns with their headers, and the
 * people's rows by the line the spreadsheet shows. What must not be kept is gone by the time this answers.
 */

export interface TableColumn {
  readonly index: number;
  readonly header: string;
  readonly kind: GuestImportColumnKind;
}

export interface TableRow {
  readonly line: number;
  readonly cells: readonly string[];
}

/** A sheet with people in it. The cells of a column of identity numbers are empty. */
export interface FileTable {
  readonly columns: readonly TableColumn[];
  readonly rows: readonly TableRow[];
}

/** A sheet as the file has it: a title over the headers, and blank rows, among them. */
interface RawSheet {
  readonly name: string | null;
  readonly rows: readonly TableRow[];
  readonly width: number;
}

export interface GuestFile {
  /** The sheets with people in them. */
  readonly sheets: readonly { readonly index: number; readonly name: string | null }[];
  readonly sheet: number;
  readonly table: FileTable;
}

/** Room for a title and a few blank rows above the headers. */
const LIMITS = { maxRows: GUEST_IMPORT_MAX_ROWS + 20, maxColumns: GUEST_IMPORT_MAX_COLUMNS };
const CSV_LINES_MAX = GUEST_IMPORT_MAX_ROWS * 25;

const NOT_A_LIST =
  "AMPM cannot read this file. Save it as an Excel workbook (.xlsx) or as “CSV UTF-8”, and choose it again.";
const OLD_EXCEL =
  "This is an older Excel file, or one with a password. Save it as an Excel workbook (.xlsx) without a password, and choose it again.";
const NOBODY =
  "There is nobody in this file. It needs a row of headers, and a row for each guest under it.";
const TOO_MANY = `There are more than ${GUEST_IMPORT_MAX_ROWS.toLocaleString("en-IN")} people in this list. Split it into smaller files.`;
const TOO_WIDE = `This list has more than ${GUEST_IMPORT_MAX_COLUMNS} columns. Take out those AMPM does not need.`;

function refused(message: string): Error {
  return errors.validation([{ path: "file", message }], message);
}

async function excelSheets(bytes: Buffer): Promise<RawSheet[]> {
  const checked = await inspectContent(bytes, new Set(["xlsx"]));
  if (!checked.ok) throw uploadRefusal(checked.reason);
  try {
    return await readXlsxValues(bytes, LIMITS);
  } catch (error) {
    if (error instanceof ContentRefusal) throw uploadRefusal(error.reason);
    throw error;
  }
}

function csvSheet(bytes: Buffer): RawSheet {
  const text = decodeCsv(bytes);
  if (text === null || text.includes("\u0000")) throw refused(NOT_A_LIST);
  if (text.split(/\r\n?|\n/, CSV_LINES_MAX + 1).length > CSV_LINES_MAX) throw refused(TOO_MANY);
  const parsed = parseCsv(text);
  if ("problem" in parsed) throw refused(parsed.problem);
  const rows = parsed.records.flatMap((cells, at) =>
    isBlankRow(cells) ? [] : [{ line: at + 1, cells: cells.map((cell) => cell.trim()) }],
  );
  const width = rows.reduce(
    (widest, { cells }) => Math.max(widest, cells.findLastIndex((cell) => cell !== "") + 1),
    0,
  );
  return { name: null, rows, width };
}

async function sheetsOf(bytes: Buffer): Promise<RawSheet[]> {
  const family = sniffFamily(bytes);
  if (family === "zip") return excelSheets(bytes);
  if (family === "cfb") throw refused(OLD_EXCEL);
  if (family !== null) throw refused(NOT_A_LIST);
  return [csvSheet(bytes)];
}

const filled = (cells: readonly string[]): number => cells.filter((cell) => cell !== "").length;

/** The one header a list of names may have. A title over the others says more than this. */
const NAMES_ALONE = /^(?:(?:guests?|full) )?names?$|^guests?$|^naam$|^नाम$/;

const isHeaderRow = ({ cells }: TableRow): boolean =>
  filled(cells) > 1 || cells.some((cell) => NAMES_ALONE.test(plainHeader(cell)));

/** Whether a row is somebody's already: no header is a phone number or an email address. */
const isSomebody = ({ cells }: TableRow): boolean =>
  cells.some((cell) => cell !== "" && ("value" in phoneOf(cell) || "value" in emailOf(cell)));

/** The row of headers, below any title, and the people under it. A list that starts with its people has no headers. */
function partsOf(rows: readonly TableRow[]): {
  readonly headers: readonly string[];
  readonly people: readonly TableRow[];
} {
  const at = Math.max(rows.findIndex(isHeaderRow), 0);
  const first = rows[at];
  if (!first) return { headers: [], people: [] };
  if (isSomebody(first)) return { headers: [], people: rows.slice(at) };
  return { headers: first.cells, people: rows.slice(at + 1) };
}

/** A column's name as a spreadsheet gives it one: `A` to `Z`, then `AA`. */
function letterOf(index: number): string {
  const last = String.fromCharCode(65 + (index % 26));
  return index < 26 ? last : letterOf(Math.floor(index / 26) - 1) + last;
}

function tableOf({ rows, width }: RawSheet): FileTable {
  if (width > GUEST_IMPORT_MAX_COLUMNS) throw refused(TOO_WIDE);
  const { headers, people } = partsOf(rows);
  if (people.length > GUEST_IMPORT_MAX_ROWS) throw refused(TOO_MANY);
  const columns = Array.from({ length: width }, (_, index) => index).flatMap((index) => {
    const cells = people.flatMap(({ cells: row }) => (row[index] ? [row[index]] : []));
    const said = headers[index] ?? "";
    if (said === "" && cells.length === 0) return [];
    const kind = kindOfColumn(said, cells);
    return [{ index, header: said || `Column ${letterOf(index)}`, kind }];
  });
  const kept = new Set(columns.flatMap(({ index, kind }) => (kind === "identity" ? [] : [index])));
  const cellsOf = (cells: readonly string[]): string[] =>
    Array.from({ length: width }, (_, index) =>
      kept.has(index) ? withoutAadhaar(cells[index] ?? "") : "",
    );
  return { columns, rows: people.map(({ line, cells }) => ({ line, cells: cellsOf(cells) })) };
}

/**
 * The people of one sheet of an uploaded file, or a 400 that says what to do about the file.
 *
 * @example
 * const { sheets, sheet, table } = await readGuestFile(bytes, query.sheet);
 */
export async function readGuestFile(bytes: Buffer, wanted?: number): Promise<GuestFile> {
  const all = await sheetsOf(bytes);
  const sheets = all.flatMap((sheet, index) =>
    partsOf(sheet.rows).people.length > 0 ? [{ index, name: sheet.name }] : [],
  );
  const index = wanted ?? sheets[0]?.index;
  const chosen = sheets.some((sheet) => sheet.index === index) ? all[index ?? 0] : undefined;
  if (index === undefined || !chosen) throw refused(NOBODY);
  return { sheets, sheet: index, table: tableOf(chosen) };
}
