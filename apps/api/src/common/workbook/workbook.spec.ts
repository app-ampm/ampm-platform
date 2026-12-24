import { describe, expect, it } from "vitest";

import { inspectContent } from "../../modules/documents/content/inspect-content.js";
import { partsOf, readWorkbook } from "./testing/read-workbook.js";
import { columnName, workbookOf, type Cell, type Sheet } from "./workbook.js";

const sheet = (rows: readonly (readonly Cell[])[], name = "Costs"): Sheet => ({
  name,
  columns: [
    { header: "What it was", width: 30 },
    { header: "Date", width: 13 },
    { header: "Amount (INR)", width: 18 },
    { header: "How many", width: 10 },
  ],
  rows,
});

describe("workbookOf (D-343)", () => {
  it("is an Excel file by the rules AMPM holds every upload to", async () => {
    const bytes = await workbookOf([sheet([["Flowers", null, null, null]])]);
    expect(await inspectContent(bytes, new Set(["xlsx"]))).toEqual({ ok: true, kind: "xlsx" });
  });

  it("keeps texts as texts, days as days and amounts as numbers, and leaves out what is not there", async () => {
    const bytes = await workbookOf([
      sheet([
        ["Flowers", { day: "2027-04-21" }, { rupees: "125000.50" }, { count: 3 }],
        [null, null, { rupees: "-0.05" }, { count: 0 }],
      ]),
      sheet([], "Nothing yet"),
    ]);
    expect(await readWorkbook(bytes)).toEqual([
      {
        name: "Costs",
        columns: ["What it was", "Date", "Amount (INR)", "How many"],
        rows: [
          {
            "What it was": "Flowers",
            Date: "2027-04-21",
            "Amount (INR)": "125000.50",
            "How many": "3",
          },
          { "Amount (INR)": "-0.05", "How many": "0" },
        ],
      },
      expect.objectContaining({ name: "Nothing yet", rows: [] }),
    ]);
  });

  it("counts days as Excel does", async () => {
    const parts = await partsOf(await workbookOf([sheet([[null, { day: "2027-01-01" }]])]));
    // What Excel shows for 1 January 2027 when the cell is set to "Number".
    expect(parts.get("xl/worksheets/sheet1.xml")).toContain('<c r="B2" s="2"><v>46388</v></c>');
  });

  it("never lets a text run as a formula, nor break the file", async () => {
    const texts = ['=HYPERLINK("http://x")', "+91 98", '<b> & "co" ]]>', "  राधा 💐  ", "a\nb"];
    const bytes = await workbookOf([
      sheet([...texts.map((text) => [text]), ["bell\u0007 \ud83d"]]),
    ]);
    const [read] = await readWorkbook(bytes);
    expect(read?.rows.map((row) => row["What it was"])).toEqual([...texts, "bell "]);
    const parts = await partsOf(bytes);
    expect(parts.get("xl/worksheets/sheet1.xml")).not.toContain("<f>");
    expect(await inspectContent(bytes, new Set(["xlsx"]))).toMatchObject({ ok: true });
  });

  it("cuts a text longer than a cell holds, which Excel would call damage", async () => {
    const [read] = await readWorkbook(await workbookOf([sheet([["a".repeat(40_000)]])]));
    expect(read?.rows[0]?.["What it was"]).toHaveLength(32_767);
  });

  it("makes the same file of the same rows", async () => {
    const make = () => workbookOf([sheet([["Flowers"]])]);
    expect((await make()).equals(await make())).toBe(true);
  });
});

describe("columnName", () => {
  it.each([
    [0, "A"],
    [25, "Z"],
    [26, "AA"],
    [701, "ZZ"],
    [702, "AAA"],
  ])("%i is %s", (index, name) => {
    expect(columnName(index)).toBe(name);
  });
});
