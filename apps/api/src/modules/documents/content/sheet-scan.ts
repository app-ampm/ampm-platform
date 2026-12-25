import { parseTag } from "./ooxml-parts.js";
import { decodeXmlEntities, type XmlEvents, XmlScanner } from "./xml-scan.js";

/*
 * What a workbook's texts and one of its sheets hold, read as the parts are inflated (D-360). Values only: a formula
 * is read as what it last came to, and never run. The checks of what the file may carry are `inspectContent`'s.
 */

/** A row with something in it, and its number as the spreadsheet shows it. */
export interface ValueRow {
  readonly line: number;
  readonly cells: string[];
}

export interface SheetLimits {
  /** The rows kept; one more than that is kept too, so a reader sees that there were more. */
  readonly maxRows: number;
  readonly maxColumns: number;
}

const NAME = /^<([^\s/>]+)/;
const CELL = /^([A-Z]{1,3})([1-9]\d{0,6})$/;
/** A character Excel writes as its code (`_x000D_` for a carriage return). */
const ESCAPED = /_x([0-9A-Fa-f]{4})_/g;
const MERGES_MAX = 10_000;

const localOf = (name: string): string => name.slice(name.indexOf(":") + 1);
const localName = (raw: string): string => localOf(NAME.exec(raw)?.[1] ?? "");
const isWhole = (raw: string): boolean => raw.endsWith("/>");

const columnOf = (letters: string): number =>
  [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

function placeOf(ref: string): { readonly column: number; readonly line: number } | null {
  const [, letters, digits] = CELL.exec(ref) ?? [];
  return letters && digits ? { column: columnOf(letters), line: Number(digits) } : null;
}

const plainText = (pieces: readonly Buffer[]): string =>
  decodeXmlEntities(Buffer.concat(pieces).toString("utf8"))
    .replace(ESCAPED, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
    .normalize("NFC");

/** A number as it is typed: a phone number kept as `9.810011223E9` has all its digits again. */
function numberText(text: string): string {
  const number = Number(text);
  if (text.trim() === "" || !Number.isFinite(number)) return text;
  return Number.isInteger(number) && Math.abs(number) < 1e21 ? number.toFixed(0) : String(number);
}

/** Text between the tags of a part, but for how a Japanese or Chinese name is said (`rPh`). */
abstract class TextScan implements XmlEvents {
  protected pieces: Buffer[] = [];
  private isAside = false;
  readonly scanner: XmlScanner;

  constructor(part: string) {
    this.scanner = new XmlScanner(this, part);
  }

  startTag(raw: string): void {
    const name = localName(raw);
    if (isWhole(raw)) return this.whole(name, raw);
    if (name === "rPh") this.isAside = true;
    else if (!this.isAside && (name === "t" || name === "v")) this.scanner.capture = true;
    else this.opened(name, raw);
  }

  endTag(raw: string): void {
    const name = localOf(raw);
    if (name === "rPh") this.isAside = false;
    else if (name === "t" || name === "v") this.scanner.capture = false;
    else this.closed(name);
  }

  text(bytes: Buffer): void {
    this.pieces.push(Buffer.from(bytes));
  }

  protected abstract opened(name: string, raw: string): void;
  protected abstract closed(name: string): void;
  protected whole(_name: string, _raw: string): void {
    // Most empty tags say nothing.
  }
}

/** The texts a workbook's cells share (`sharedStrings.xml`), by their place. */
export class StringsScan extends TextScan {
  readonly strings: string[] = [];

  protected opened(name: string): void {
    if (name === "si") this.pieces = [];
  }

  protected closed(name: string): void {
    if (name === "si") this.strings.push(plainText(this.pieces));
  }

  protected override whole(name: string): void {
    if (name === "si") this.strings.push("");
  }
}

/** One sheet's rows. Of merged cells every one down has what the first says, as it reads on the screen. */
export class SheetScan extends TextScan {
  readonly rows: ValueRow[] = [];
  /** How many columns have something in them, those past the limit counted and not kept. */
  width = 0;
  private readonly merges: string[] = [];
  private line = 0;
  private column = -1;
  private type = "";
  private cells: string[] = [];

  constructor(
    part: string,
    private readonly strings: readonly string[],
    private readonly limits: SheetLimits,
  ) {
    super(part);
  }

  protected opened(name: string, raw: string): void {
    if (name === "row") this.startRow(raw);
    else if (name === "c") this.startCell(raw);
  }

  protected closed(name: string): void {
    if (name === "c") this.endCell();
    else if (name === "row") this.endRow();
  }

  protected override whole(name: string, raw: string): void {
    if (name === "row") this.startRow(raw);
    else if (name === "c") this.startCell(raw);
    else if (name === "mergeCell" && this.merges.length < MERGES_MAX) {
      this.merges.push(parseTag(raw, "a sheet").attributes.get("ref") ?? "");
    }
  }

  /** Fills merged cells down. Called once, when the part has been read. */
  finish(): void {
    const byLine = new Map(this.rows.map((row) => [row.line, row.cells]));
    const last = this.rows.at(-1)?.line ?? 0;
    for (const merge of this.merges) {
      const [from, to] = merge.split(":").map(placeOf);
      const text = from ? byLine.get(from.line)?.[from.column] : undefined;
      if (!from || !to || !text) continue;
      for (let line = from.line + 1; line <= Math.min(to.line, last); line++) {
        const cells = byLine.get(line);
        if (cells) cells[from.column] ||= text;
      }
    }
  }

  private startRow(raw: string): void {
    const said = Number(parseTag(raw, "a sheet").attributes.get("r"));
    this.line = Number.isInteger(said) && said > 0 ? said : this.line + 1;
    this.column = -1;
    this.cells = [];
  }

  private startCell(raw: string): void {
    const { attributes } = parseTag(raw, "a sheet");
    this.column = placeOf(attributes.get("r") ?? "")?.column ?? this.column + 1;
    this.type = attributes.get("t") ?? "n";
    this.pieces = [];
  }

  private endCell(): void {
    if (this.rows.length > this.limits.maxRows) return;
    const text = this.valueOf(plainText(this.pieces)).trim();
    this.pieces = [];
    if (text === "") return;
    this.width = Math.max(this.width, this.column + 1);
    if (this.column < this.limits.maxColumns) this.cells[this.column] = text;
  }

  private valueOf(text: string): string {
    if (this.type === "s") return this.strings[Number(text)] ?? "";
    if (this.type === "n") return numberText(text);
    if (this.type === "b") return text === "1" ? "Yes" : "No";
    // What a formula says when it cannot be worked out ("#REF!") is nobody's answer.
    return this.type === "e" ? "" : text;
  }

  private endRow(): void {
    if (this.cells.length === 0 || this.rows.length > this.limits.maxRows) return;
    this.rows.push({ line: this.line, cells: Array.from(this.cells, (cell) => cell ?? "") });
  }
}
