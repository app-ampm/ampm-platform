/*
 * CSV text for the staff workspace's exports, made in the app (the audit log, Finance's payments) and on the server
 * (the reports, D-342): RFC-4180 quoting and CRLF lines, so a spreadsheet opens it as written.
 */

/**
 * A leading `=`, `+`, `-`, `@`, tab or carriage return makes a spreadsheet read the cell as a formula
 * (CSV injection); exports carry names people typed, so such a cell is kept as text with a leading `'`.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * The same further into a cell, after a character some spreadsheets take for the end of one: where the list
 * separator is a semicolon, "Table 4;=A1" opens as two cells, and quoting alone does not hold them together.
 */
const FORMULA_WITHIN = /([;\t\r\n][\s"']*)(?=[=+\-@])/g;

/** A number below zero starts like one and is none: a spreadsheet can add it up only while it stays a number. */
const BELOW_ZERO = /^-\d+(\.\d+)?$/;

/**
 * One field: kept as text where it would start a formula, quoted when it holds a separator, quote or newline.
 *
 * @example
 * csvCell("=SUM(A1)"); // "'=SUM(A1)"
 */
export function csvCell(value: string): string {
  const isFormula = FORMULA_START.test(value) && !BELOW_ZERO.test(value);
  const text = (isFormula ? `'${value}` : value).replace(FORMULA_WITHIN, "$1'");
  return /[",;\t\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Rows of fields as CSV text: one line per row, CRLF between them.
 *
 * @example
 * csvText([["Account", "Plan"], ["Nisha & Arjun", "Hotel Discovery"]]);
 */
export function csvText(rows: readonly (readonly string[])[]): string {
  return rows.map((cells) => cells.map(csvCell).join(",")).join("\r\n");
}
