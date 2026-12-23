import { zipOf, type ZipPart } from "./zip.js";

/*
 * An Excel workbook (ECMA-376, "xlsx"): plain tables with their headings, days that are days and amounts that add up.
 * No formula, no link and no macro. A text is always kept as text, so one that starts with "=" does nothing (P-10).
 */

/** What a cell holds: a text, a day ("2027-04-21"), an amount in rupees ("125000.00"), a number, or nothing. */
export type Cell =
  | string
  | { readonly day: string }
  | { readonly rupees: string }
  | { readonly count: number }
  | null;

export interface SheetColumn {
  readonly header: string;
  /** In characters, as Excel counts it. */
  readonly width: number;
}

export interface Sheet {
  /** Up to 31 letters, digits and spaces: the name on its tab. */
  readonly name: string;
  readonly columns: readonly SheetColumn[];
  readonly rows: readonly (readonly Cell[])[];
}

/** The type a browser is told, so that the file opens in a spreadsheet. */
export const WORKBOOK_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const PART_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";
const DECLARED = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/** The most a cell holds; Excel calls a file with a longer one damaged. */
const LONGEST_TEXT = 32_767;
/** Excel counts days from this one. */
const DAY_ZERO = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;

/** The looks a cell can have, by their place in `STYLES`. */
const LOOK = { heading: 1, day: 2, rupees: 3 } as const;

const STYLES = `${DECLARED}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\ mmm\\ yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const ESCAPED: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

/** Whether XML 1.0 can carry the character at all; a lone half of a pair it cannot. */
const isWritable = (point: number): boolean =>
  point === 0x9 ||
  point === 0xa ||
  point === 0xd ||
  (point >= 0x20 && point <= 0xd7ff) ||
  (point >= 0xe000 && point <= 0xfffd) ||
  point >= 0x10000;

function escaped(text: string): string {
  const kept = [...text].filter((letter) => isWritable(letter.codePointAt(0) ?? 0)).join("");
  return kept.slice(0, LONGEST_TEXT).replace(/[&<>"]/g, (letter) => ESCAPED[letter] ?? letter);
}

/** Every text of the workbook once, and its place among them: where Excel keeps texts. */
class Texts {
  private readonly places = new Map<string, number>();

  placeOf(text: string): number {
    const place = this.places.get(text) ?? this.places.size;
    this.places.set(text, place);
    return place;
  }

  part(): ZipPart {
    const items = [...this.places.keys()].map(
      (text) => `<si><t xml:space="preserve">${escaped(text)}</t></si>`,
    );
    const text = `${DECLARED}<sst xmlns="${MAIN}" uniqueCount="${items.length}">${items.join("")}</sst>`;
    return { name: "xl/sharedStrings.xml", text };
  }
}

/** "A" for the first column, "AA" for the twenty-seventh. */
export function columnName(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26));
  return index < 26 ? letter : `${columnName(Math.floor(index / 26) - 1)}${letter}`;
}

const dayNumber = (day: string): number => (Date.parse(`${day}T00:00:00.000Z`) - DAY_ZERO) / DAY_MS;

function cellXml(cell: Cell, at: string, texts: Texts): string {
  if (cell === null || cell === "") return "";
  if (typeof cell === "string") return `<c r="${at}" t="s"><v>${texts.placeOf(cell)}</v></c>`;
  if ("day" in cell) return `<c r="${at}" s="${LOOK.day}"><v>${dayNumber(cell.day)}</v></c>`;
  if ("rupees" in cell) return `<c r="${at}" s="${LOOK.rupees}"><v>${cell.rupees}</v></c>`;
  return `<c r="${at}"><v>${cell.count}</v></c>`;
}

function sheetXml({ columns, rows }: Sheet, texts: Texts): string {
  const widths = columns.map(
    ({ width }, index) =>
      `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
  );
  const headings = columns.map(
    ({ header }, index) =>
      `<c r="${columnName(index)}1" s="${LOOK.heading}" t="s"><v>${texts.placeOf(header)}</v></c>`,
  );
  const lines = rows.map((cells, index) => {
    const line = index + 2;
    const xml = cells.map((cell, at) => cellXml(cell, `${columnName(at)}${line}`, texts));
    return `<row r="${line}">${xml.join("")}</row>`;
  });
  // The headings stay in sight while the rows are read.
  const view =
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
  return `${DECLARED}<worksheet xmlns="${MAIN}">${view}<cols>${widths.join("")}</cols><sheetData><row r="1">${headings.join("")}</row>${lines.join("")}</sheetData></worksheet>`;
}

const relation = (id: number, kind: string, target: string): string =>
  `<Relationship Id="rId${id}" Type="${OFFICE}/${kind}" Target="${target}"/>`;

const relations = (items: readonly string[]): string =>
  `${DECLARED}<Relationships xmlns="${PACKAGE}/relationships">${items.join("")}</Relationships>`;

const typed = (part: string, kind: string): string =>
  `<Override PartName="/${part}" ContentType="${PART_TYPE}.${kind}+xml"/>`;

/** What the package is made of, and how its parts hang together. */
function packageParts(sheets: readonly Sheet[]): ZipPart[] {
  const numbers = sheets.map((_, index) => index + 1);
  const named = sheets.map(
    ({ name }, index) =>
      `<sheet name="${escaped(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
  );
  const types = [
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    typed("xl/workbook.xml", "sheet.main"),
    ...numbers.map((number) => typed(`xl/worksheets/sheet${number}.xml`, "worksheet")),
    typed("xl/styles.xml", "styles"),
    typed("xl/sharedStrings.xml", "sharedStrings"),
  ];
  const inside = [
    ...numbers.map((number) => relation(number, "worksheet", `worksheets/sheet${number}.xml`)),
    relation(sheets.length + 1, "styles", "styles.xml"),
    relation(sheets.length + 2, "sharedStrings", "sharedStrings.xml"),
  ];
  return [
    {
      name: "[Content_Types].xml",
      text: `${DECLARED}<Types xmlns="${PACKAGE}/content-types">${types.join("")}</Types>`,
    },
    { name: "_rels/.rels", text: relations([relation(1, "officeDocument", "xl/workbook.xml")]) },
    {
      name: "xl/workbook.xml",
      text: `${DECLARED}<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><bookViews><workbookView/></bookViews><sheets>${named.join("")}</sheets></workbook>`,
    },
    { name: "xl/_rels/workbook.xml.rels", text: relations(inside) },
    { name: "xl/styles.xml", text: STYLES },
  ];
}

/**
 * A workbook with these sheets, as the bytes of an Excel file.
 *
 * @example
 * const bytes = await workbookOf([
 *   { name: "Costs", columns: [{ header: "Amount", width: 16 }], rows: [[{ rupees: "1250.00" }]] },
 * ]);
 */
export async function workbookOf(sheets: readonly Sheet[]): Promise<Buffer> {
  const texts = new Texts();
  const pages = sheets.map((sheet, index) => ({
    name: `xl/worksheets/sheet${index + 1}.xml`,
    text: sheetXml(sheet, texts),
  }));
  return zipOf([...packageParts(sheets), ...pages, texts.part()]);
}
