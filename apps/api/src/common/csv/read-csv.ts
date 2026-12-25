/*
 * CSV as spreadsheets write it, for every import (the hotels', D-181; a wedding's guests, D-360). `decodeCsv` turns the
 * uploaded bytes into text, refusing anything but UTF-8. `parseCsv` is a small RFC-4180 state machine (quoted fields,
 * escaped `""`, embedded commas and newlines; a record ends at LF, CR or CRLF) that holds memory near the file's size
 * and reads a quote as spreadsheets do: one opens a quoted cell only at the cell's start, and a quoted cell that never
 * closes refuses the file rather than swallow the rows below it.
 */

/** Why a file that is not UTF-8 text is refused. */
export const NOT_UTF8 = "Save the file as UTF-8 CSV (in Excel: CSV UTF-8) and upload it again";

/**
 * Why a file holding the null character is refused: no database text column can store it. Text copied
 * from a PDF can carry one, and a UTF-16 file read as UTF-8 is full of them.
 */
export const HAS_NUL =
  "The file holds a null character, which text copied from a PDF or a UTF-16 file can carry; remove it, save the file as UTF-8 CSV and upload it again";

/**
 * The uploaded bytes as text: UTF-8 only, its byte-order mark dropped, in Unicode's composed form (NFC),
 * so a name spelt with a combining accent, as text copied from some PDFs arrives, reads as the same name
 * typed in the staff app. The stored room and venue names are compared in NFC too, and a hotel's slug is
 * made from its composed name (`slugify`); any other stored value, a hotel's name among them, is compared
 * as stored, so one stored decomposed that a row fills plans a one-off update that stores it composed.
 * Null when the bytes are not valid UTF-8 or carry the replacement character, the trace a browser leaves
 * when it reads another encoding as UTF-8 (Excel's plain "CSV" is Windows-1252). Composing never touches
 * a comma, a quote or a line break.
 *
 * @example
 * decodeCsv(new TextEncoder().encode("\uFEFFdestinationSlug,name")); // "destinationSlug,name"
 * decodeCsv(new TextEncoder().encode("name\nCafe\u0301")); // "name\nCaf\u00e9"
 */
export function decodeCsv(bytes: Uint8Array): string | null {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
  return text.includes("\uFFFD") ? null : text.normalize("NFC");
}

/**
 * The longest cell a file may hold: twice the widest column (an address, a description or notes take
 * 10,000 characters), so a cell a little over its column is a row error and only a runaway one refuses
 * the file.
 */
export const CSV_MAX_CELL_LENGTH = 20_000;

/** The most cells one record may hold: room for stray trailing commas beside the template's columns. */
export const CSV_MAX_CELLS = 200;

/** A CSV text's records, or why the read stopped part-way. */
export type CsvRecords = { readonly records: string[][] } | { readonly problem: string };

const QUOTE = 0x22;
const COMMA = 0x2c;
const LF = 0x0a;
const CR = 0x0d;
const SPACE = 0x20;
const TAB = 0x09;

/**
 * Reads CSV text into records. Each run of plain characters is taken with one slice, never a character
 * at a time (one string per character held about 170 MB for a 5 MiB cell), and a cell over
 * {@link CSV_MAX_CELL_LENGTH} characters, a record over {@link CSV_MAX_CELLS} cells or a quote that never
 * closes stops the read. A quote opens quotes only before anything but blanks in its cell, so `55" TV`
 * is text, as Excel and Python's csv read it; inside quotes `""` is one quote. LF, CR and CRLF each end
 * a record (Excel for Mac ends them with CR alone).
 *
 * @example
 * parseCsv('name,note\n"Lake, Palace",x'); // { records: [["name", "note"], ["Lake, Palace", "x"]] }
 */
export function parseCsv(text: string): CsvRecords {
  return new CsvReader(text).read();
}

class CsvReader {
  private readonly records: string[][] = [];
  private record: string[] = [];
  private parts: string[] = [];
  private cellLength = 0;
  private start = 0;
  private inQuotes = false;
  /** Whether the cell holds anything but blanks yet: after that a quote is text. */
  private started = false;

  constructor(private readonly text: string) {}

  read(): CsvRecords {
    let i = 0;
    while (i < this.text.length) {
      const next = this.inQuotes ? this.quoted(i) : this.plain(i);
      if (typeof next === "string") return { problem: next };
      i = next;
    }
    const problem = this.finish();
    return problem === null ? { records: this.records } : { problem };
  }

  /** Inside quotes only a quote matters: `""` is a literal quote, a lone one closes the quotes. */
  private quoted(i: number): number | string {
    if (this.text.charCodeAt(i) !== QUOTE) return i + 1;
    const escaped = this.text.charCodeAt(i + 1) === QUOTE;
    const problem = this.take(i) ?? (escaped ? this.add('"') : null);
    if (problem !== null) return problem;
    if (!escaped) this.inQuotes = false;
    this.start = escaped ? i + 2 : i + 1;
    return this.start;
  }

  /**
   * Outside quotes a comma ends a cell, and LF, CR or CRLF a record; a quote opens quotes when it starts
   * the cell (blanks aside), and is text anywhere else.
   */
  private plain(i: number): number | string {
    const c = this.text.charCodeAt(i);
    if (c === QUOTE && !this.started) return this.openQuotes(i);
    if (c !== COMMA && c !== LF && c !== CR) {
      if (c !== SPACE && c !== TAB) this.started = true;
      return i + 1;
    }
    const problem = this.take(i) ?? this.endCell();
    if (problem !== null) return problem;
    if (c !== COMMA) this.endRecord();
    this.start = c === CR && this.text.charCodeAt(i + 1) === LF ? i + 2 : i + 1;
    return this.start;
  }

  private openQuotes(i: number): number | string {
    const problem = this.take(i);
    if (problem !== null) return problem;
    this.inQuotes = true;
    this.started = true;
    this.start = i + 1;
    return this.start;
  }

  /** Adds the plain run that ends before `end` to the cell. */
  private take(end: number): string | null {
    return end > this.start ? this.add(this.text.slice(this.start, end)) : null;
  }

  private add(piece: string): string | null {
    this.parts.push(piece);
    this.cellLength += piece.length;
    if (this.cellLength <= CSV_MAX_CELL_LENGTH) return null;
    const hint = this.inQuotes ? ", so check that its closing quote is there" : "";
    return `Line ${this.line()} has a cell longer than ${CSV_MAX_CELL_LENGTH.toLocaleString("en-IN")} characters; no column takes one that long${hint}.`;
  }

  private endCell(): string | null {
    this.record.push(this.parts.join(""));
    this.parts = [];
    this.cellLength = 0;
    this.started = false;
    if (this.record.length <= CSV_MAX_CELLS) return null;
    return `Line ${this.line()} has more than ${CSV_MAX_CELLS} cells; no import template has that many columns.`;
  }

  private endRecord(): void {
    this.records.push(this.record);
    this.record = [];
  }

  /** The record being read, counted from 1 (a record's cells may run over several lines). */
  private line(): number {
    return this.records.length + 1;
  }

  /** The last record, unless the text ended with its line break; refused while a quote is open. */
  private finish(): string | null {
    if (this.inQuotes) {
      return `Line ${this.line()} opens a quote that never closes; close the quoted cell, or remove the quote.`;
    }
    const problem = this.take(this.text.length);
    if (problem !== null) return problem;
    if (this.parts.length === 0 && this.record.length === 0) return null;
    const cellProblem = this.endCell();
    if (cellProblem !== null) return cellProblem;
    this.endRecord();
    return null;
  }
}

/** A row is blank (a spreadsheet's trailing empty line) when every cell is empty after trimming. */
export function isBlankRow(cells: readonly string[]): boolean {
  return cells.every((cell) => cell.trim() === "");
}
