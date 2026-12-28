import { describe, expect, it } from "vitest";

import { csvCell, csvText } from "./csv";

describe("csvCell", () => {
  it("leaves a plain field as it is", () => {
    expect(csvCell("Nisha & Arjun")).toBe("Nisha & Arjun");
  });

  it("quotes a field with a comma, quote or newline, doubling inner quotes", () => {
    expect(csvCell('Sharma, "the elder"')).toBe('"Sharma, ""the elder"""');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
  });

  it.each(['=HYPERLINK("http://x")', "+91 98765", "-1+2", "@SUM(A1)", "\tcmd"])(
    "keeps %j as text, never a formula",
    (value) => {
      expect(csvCell(value).replace(/^"/, "").startsWith("'")).toBe(true);
    },
  );

  it.each([
    ["Table 4;=A1", '"Table 4;\'=A1"'],
    ["Table 4; =A1", '"Table 4; \'=A1"'],
    ["x\t@SUM(A1)", '"x\t\'@SUM(A1)"'],
    ["two\n+lines", '"two\n\'+lines"'],
    ['x;"=1+1;y', '"x;""\'=1+1;y"'],
  ])("keeps the part after a separator text as well: %j", (value, cell) => {
    expect(csvCell(value)).toBe(cell);
  });

  it("quotes a semicolon or a tab, which end a cell in some spreadsheets", () => {
    expect(csvCell("Sharma; the elder")).toBe('"Sharma; the elder"');
    expect(csvCell("a\tb")).toBe('"a\tb"');
  });

  it("keeps a number below zero a number", () => {
    expect(csvCell("-1250.50")).toBe("-1250.50");
    expect(csvCell("-7")).toBe("-7");
  });
});

describe("csvText", () => {
  it("joins fields with commas and rows with CRLF", () => {
    expect(
      csvText([
        ["a", "b"],
        ["c", "d, e"],
      ]),
    ).toBe('a,b\r\nc,"d, e"');
  });
});
