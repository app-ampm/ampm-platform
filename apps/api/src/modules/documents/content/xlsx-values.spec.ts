import { describe, expect, it } from "vitest";

import { workbookOf } from "../../../common/workbook/workbook.js";
import { TRANSITIONAL_RELS } from "./testing/ooxml-builder.js";
import { writeZip } from "./testing/zip-writer.js";
import { MAX_VALUES_EXPANSION, readXlsxValues } from "./xlsx-values.js";

const LIMITS = { maxRows: 100, maxColumns: 10 };
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const PACKAGE_RELS = "http://schemas.openxmlformats.org/package/2006/relationships";

const rels = (...targets: readonly (readonly [string, string])[]): string =>
  `<Relationships xmlns="${PACKAGE_RELS}">${targets
    .map(
      ([type, target], at) =>
        `<Relationship Id="rId${at + 1}" Type="${TRANSITIONAL_RELS}/${type}" Target="${target}"/>`,
    )
    .join("")}</Relationships>`;

interface Book {
  /** What is inside each sheet's `<worksheet>`. */
  readonly sheets: readonly string[];
  readonly strings?: string;
  readonly states?: readonly string[];
}

/** An Excel file by hand, for what AMPM's own writer never writes. */
function bookOf({ sheets, strings = "", states = [] }: Book): Buffer {
  const tags = sheets.map(
    (_, at) =>
      `<sheet name="Tab ${at + 1}" sheetId="${at + 1}" r:id="rId${at + 1}" state="${states[at] ?? "visible"}"/>`,
  );
  return writeZip([
    { name: "_rels/.rels", data: rels(["officeDocument", "xl/workbook.xml"]) },
    {
      name: "xl/workbook.xml",
      data: `<workbook xmlns="${MAIN}" xmlns:r="${TRANSITIONAL_RELS}"><sheets>${tags.join("")}</sheets></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: rels(
        ...sheets.map((_, at) => ["worksheet", `worksheets/sheet${at + 1}.xml`] as const),
        ["sharedStrings", "/xl/sharedStrings.xml"],
      ),
    },
    { name: "xl/sharedStrings.xml", data: `<sst xmlns="${MAIN}">${strings}</sst>` },
    ...sheets.map((data, at) => ({
      name: `xl/worksheets/sheet${at + 1}.xml`,
      data: `<worksheet xmlns="${MAIN}">${data}</worksheet>`,
    })),
  ]);
}

const rowsOf = async (book: Book, limits = LIMITS) =>
  (await readXlsxValues(bookOf(book), limits)).map(({ rows }) => rows.map(({ cells }) => cells));

describe("readXlsxValues (D-360)", () => {
  it("reads back what AMPM's own writer wrote, by the line of the sheet", async () => {
    const columns = ["Name", "Mobile", "How many"].map((header) => ({ header, width: 20 }));
    const rows = [
      ["Kabir Sethi", "+91 98100 11223", { count: 4 }],
      ["राधा & Co", null, { count: 0 }],
    ];
    const bytes = await workbookOf([{ name: "Guests", columns, rows }]);
    expect(await readXlsxValues(bytes, LIMITS)).toEqual([
      {
        name: "Guests",
        width: 3,
        rows: [
          { line: 1, cells: ["Name", "Mobile", "How many"] },
          { line: 2, cells: ["Kabir Sethi", "+91 98100 11223", "4"] },
          { line: 3, cells: ["राधा & Co", "", "0"] },
        ],
      },
    ]);
  });

  it("reads each way a spreadsheet keeps a value, and a formula by what it last came to", async () => {
    const row = `<row r="4">
      <c r="A4" t="s"><v>0</v></c>
      <c r="B4" t="inlineStr"><is><r><t>Ishita </t></r><r><t>Sethi</t></r></is></c>
      <c r="C4"><v>9.810011223E9</v></c>
      <c r="D4" t="str"><f>A4&amp;"!"</f><v>Kabir!</v></c>
      <c r="E4" t="b"><v>1</v></c>
      <c r="F4" t="e"><v>#REF!</v></c>
      <c r="G4" s="3"/>
      <c r="H4"><v>2.5</v></c>
    </row>`;
    const strings = `<si><r><t xml:space="preserve">Kabir</t></r><rPh sb="0" eb="1"><t>KABIRU</t></rPh></si>`;
    expect(await rowsOf({ sheets: [`<sheetData>${row}</sheetData>`], strings })).toEqual([
      [["Kabir", "Ishita Sethi", "9810011223", "Kabir!", "Yes", "", "", "2.5"]],
    ]);
  });

  it("fills merged cells down, as they read on the screen, and leaves blank ones blank", async () => {
    const cell = (ref: string, text: string) =>
      `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`;
    const data = `<sheetData>
      <row r="1">${cell("A1", "Sethi")}${cell("B1", "Kabir")}</row>
      <row r="2"><c r="A2"/>${cell("B2", "Ishita")}</row>
      <row r="3">${cell("B3", "Rohan")}</row>
      <row r="4"/>
    </sheetData><mergeCells count="1"><mergeCell ref="A1:A2"/></mergeCells>`;
    expect(await rowsOf({ sheets: [data] })).toEqual([
      [
        ["Sethi", "Kabir"],
        ["Sethi", "Ishita"],
        ["", "Rohan"],
      ],
    ]);
  });

  it("leaves out the sheets a reader does not see", async () => {
    const data = `<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>`;
    const states = ["hidden", "visible", "veryHidden"];
    const sheets = await readXlsxValues(bookOf({ sheets: [data, data, data], states }), LIMITS);
    expect(sheets.map(({ name }) => name)).toEqual(["Tab 2"]);
  });

  it("stops one row past the limit, and counts the columns it does not keep", async () => {
    const rows = Array.from({ length: 50 }, (_, at) => `<row><c><v>${at}</v></c></row>`).join("");
    const wide = `<sheetData>${rows}</sheetData>`;
    const [sheet] = await readXlsxValues(bookOf({ sheets: [wide] }), { maxRows: 5, maxColumns: 2 });
    expect(sheet?.rows).toHaveLength(6);
    const far = `<sheetData><row r="1"><c r="XFD1"><v>1</v></c><c r="A1"><v>2</v></c></row></sheetData>`;
    const [reach] = await readXlsxValues(bookOf({ sheets: [far] }), LIMITS);
    expect(reach).toMatchObject({ width: 16_384, rows: [{ cells: ["2"] }] });
  });

  it("refuses a sheet that unpacks to far more than a list of people", async () => {
    const line = `<row><c><v>${"7".repeat(500)}</v></c></row>`;
    // Written thinly enough to pass the 200 to 1 of one part, so the whole of it is what is refused.
    const noise = Array.from({ length: 80 }, (_, at) => `<!--${Math.sin(at + 1)}-->`).join("");
    const block = line.repeat(20) + noise;
    const sheet = `<sheetData>${block.repeat(Math.ceil((MAX_VALUES_EXPANSION + 1) / block.length))}</sheetData>`;
    await expect(readXlsxValues(bookOf({ sheets: [sheet] }), LIMITS)).rejects.toMatchObject({
      reason: "archive_expansion",
    });
  });

  it("refuses a file without a workbook in it", async () => {
    const bytes = writeZip([{ name: "_rels/.rels", data: rels() }]);
    await expect(readXlsxValues(bytes, LIMITS)).rejects.toMatchObject({ reason: "file_damaged" });
  });
});
