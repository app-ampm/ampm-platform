import { GUEST_IMPORT_MAX_ROWS, guestImportField, type GuestFunction } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { workbookOf, type Cell } from "../../../common/workbook/workbook.js";
import { columnsToMatch } from "./import-columns.js";
import { readGuestFile } from "./import-file.js";

const csv = (...lines: readonly string[]): Buffer => Buffer.from(lines.join("\r\n"), "utf8");

const sheetOf = (name: string, [headers = [], ...rows]: readonly (readonly string[])[]) => ({
  name,
  columns: headers.map((header) => ({ header, width: 20 })),
  rows: rows as readonly (readonly Cell[])[],
});

const refusalOf = async (bytes: Buffer): Promise<string> => {
  try {
    await readGuestFile(bytes);
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : "";
  }
};

describe("readGuestFile (D-360)", () => {
  it("reads a CSV by the lines of the file, with its title and its blank lines passed over", async () => {
    const bytes = csv(
      "Sethi family list,,",
      ",,",
      "Naam,Mob no.,",
      "Kabir Sethi, 98100 11223,",
      "",
      "Ishita,,",
    );
    const file = await readGuestFile(bytes);
    expect(file).toMatchObject({ sheet: 0, sheets: [{ index: 0, name: null }] });
    expect(file.table).toEqual({
      columns: [
        { index: 0, header: "Naam", kind: "plain" },
        { index: 1, header: "Mob no.", kind: "plain" },
      ],
      rows: [
        { line: 4, cells: ["Kabir Sethi", "98100 11223"] },
        { line: 6, cells: ["Ishita", ""] },
      ],
    });
  });

  it("opens the first sheet with people in it, or the one asked for", async () => {
    const bytes = await workbookOf([
      sheetOf("Read me", [["Our list"]]),
      sheetOf("Girl side", [
        ["Name", "Food"],
        ["Asha", "Veg"],
      ]),
      sheetOf("Boy side", [
        ["Name", "Food"],
        ["Kabir", "Jain"],
        ["Rohan", "Veg"],
      ]),
    ]);
    const first = await readGuestFile(bytes);
    expect(first.sheets).toEqual([
      { index: 1, name: "Girl side" },
      { index: 2, name: "Boy side" },
    ]);
    expect(first).toMatchObject({
      sheet: 1,
      table: { rows: [{ line: 2, cells: ["Asha", "Veg"] }] },
    });
    expect((await readGuestFile(bytes, 2)).table.rows).toHaveLength(2);
    await expect(readGuestFile(bytes, 0)).rejects.toThrow("There is nobody");
  });

  it("drops a column of identity numbers, and one written into a remark, as it reads (AC-35.4)", async () => {
    const { table } = await readGuestFile(
      csv(
        "Name,Aadhaar,Doc,Remarks",
        "Kabir,2345 6789 0124,ABCDE1234F,Aadhaar 2345 6789 0124",
        "Ishita,none,PQRST9876Z,Veg",
      ),
    );
    expect(table.columns.map(({ kind }) => kind)).toEqual([
      "plain",
      "identity",
      "identity",
      "plain",
    ]);
    expect(table.rows.map(({ cells }) => cells)).toEqual([
      ["Kabir", "", "", "Aadhaar (ID number left out)"],
      ["Ishita", "", "", "Veg"],
    ]);
  });

  it("names a column without a header as the spreadsheet does, and passes over an empty one", async () => {
    const { table } = await readGuestFile(csv("Name,,,", "Kabir,,Jain,", "Ishita,,Veg,"));
    expect(table.columns.map(({ index, header }) => [index, header])).toEqual([
      [0, "Name"],
      [2, "Column C"],
    ]);
  });

  it("loses nobody of a list without headers", async () => {
    const { table } = await readGuestFile(
      csv("Our guests,", "Kabir Sethi,98100 11223", "Ishita Sethi,98100 11224"),
    );
    expect(table.columns.map(({ header }) => header)).toEqual(["Column A", "Column B"]);
    expect(table.rows.map(({ line }) => line)).toEqual([2, 3]);
    const { table: names } = await readGuestFile(csv("Guest names", "Kabir", "Ishita"));
    expect(names.rows).toHaveLength(2);
  });

  it("says what to do about a file it cannot read", async () => {
    expect(await refusalOf(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toMatch(
      /older Excel file/,
    );
    expect(await refusalOf(Buffer.from("%PDF-1.7\n"))).toMatch(/cannot read this file/);
    expect(await refusalOf(Buffer.from([0x4e, 0x61, 0x6d, 0xe9, 0x0a]))).toMatch(
      /cannot read this file/,
    );
    expect(await refusalOf(csv("Name,Food"))).toMatch(/nobody in this file/);
    expect(await refusalOf(csv())).toMatch(/nobody in this file/);
    expect(await refusalOf(csv('Name,"Food', "Kabir,Veg"))).toMatch(/quote/);
    const many = Array.from({ length: GUEST_IMPORT_MAX_ROWS + 1 }, (_, at) => `Guest ${at},Veg`);
    expect(await refusalOf(csv("Name,Food", ...many))).toMatch(/more than 2,000 people/);
    const wide = Array.from({ length: 61 }, (_, at) => `c${at}`).join(",");
    expect(await refusalOf(csv(wide, wide))).toMatch(/more than 60 columns/);
  });
});

describe("columnsToMatch", () => {
  const sangeet = {
    id: "0192f3a0-7d3e-7000-8000-000000000001",
    name: "Sangeet",
    kind: "sangeet",
    date: "2027-02-10",
  };
  const functions: readonly GuestFunction[] = [sangeet];
  const match = async (header: string, fields = guestImportField.options) => {
    const { table } = await readGuestFile(csv(header, header.replace(/[^,]+/g, "x")));
    return columnsToMatch(table, fields, functions).map(
      ({ suggestion }) => suggestion?.field ?? null,
    );
  };

  it("knows the headers of the board's own list", async () => {
    const { table } = await readGuestFile(
      csv(
        "Naam,Mob no.,Family,Veg/NV/Jain,Aadhaar,Remarks",
        "Kabir Sethi,98100 11223,Sethi,Jain,234567890124,Uses a wheelchair",
        "Ishita Sethi,98100 11224,Sethi,NV,,",
      ),
    );
    expect(columnsToMatch(table, guestImportField.options, functions)).toEqual([
      expect.objectContaining({
        suggestion: { field: "name", functionId: null },
        samples: ["Kabir Sethi", "Ishita Sethi"],
      }),
      expect.objectContaining({ suggestion: { field: "phone", functionId: null } }),
      expect.objectContaining({ suggestion: { field: "household", functionId: null } }),
      expect.objectContaining({ suggestion: { field: "dietaryPreference", functionId: null } }),
      { index: 4, header: "Aadhaar", kind: "identity", samples: [], suggestion: null },
      expect.objectContaining({
        suggestion: { field: "internalNotes", functionId: null },
        samples: ["Uses a wheelchair", null],
      }),
    ]);
  });

  it.each([
    ["Name of Guest,Contact No,WhatsApp No,Email ID", ["name", "phone", "whatsappNumber", "email"]],
    [
      "Title,First Name,Last Name,Relation",
      ["salutation", "firstName", "lastName", "relationToCouple"],
    ],
    ["Guest,Pax,Category,City", ["name", "people", "tier", "city"]],
    ["Name,Side,Age,Meal preference", ["name", "side", "age", "dietaryPreference"]],
    ["नाम,मोबाइल,परिवार", ["name", "phone", "household"]],
    ["Name,Sangeet,Invited to,Sr. No", ["name", "function", "functions", null]],
  ])("reads %s", async (header, fields) => {
    expect(await match(header)).toEqual(fields);
  });

  it("says the same thing of one column only", async () => {
    expect(await match("Name,Mobile,Mobile 2")).toEqual(["name", "phone", null]);
  });

  it("leaves what a guest needs for the team to say, and shows none of it (AC-35.4)", async () => {
    const { table } = await readGuestFile(csv("Name,Allergies", "Kabir,Peanuts"));
    expect(columnsToMatch(table, guestImportField.options, [])[1]).toEqual({
      index: 1,
      header: "Allergies",
      kind: "private",
      samples: [],
      suggestion: null,
    });
  });

  it("never offers what the person may not write", async () => {
    expect(await match("Name,Remarks", ["name"])).toEqual(["name", null]);
  });
});
