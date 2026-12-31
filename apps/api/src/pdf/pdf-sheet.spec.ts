import { describe, expect, it, vi } from "vitest";

import { fontFor } from "./pdf-fonts.js";
import { PdfSheet } from "./pdf-sheet.js";
import type { PdfRow } from "./pdf-table.js";

const COLUMNS = [
  { header: "What", share: 3 },
  { header: "Amount", share: 1, align: "right" },
] as const;

const rowsOf = (count: number): PdfRow[] =>
  Array.from({ length: count }, (_, index) => ({
    cells: [`Line ${index}`, "₹1,000"],
    detail: "The whole wedding",
  }));

async function made(rows: readonly PdfRow[], madeOn = new Date("2026-12-23T00:00:00Z")) {
  const sheet = new PdfSheet({ title: "A statement", madeOn, foot: "AMPM-2027-0001" });
  sheet.masthead("Statement");
  sheet.title("Rhea & Aarav");
  sheet.table({ columns: COLUMNS, rows });
  return sheet.finish();
}

/** How many pages the file says it has. */
const pagesIn = (file: Buffer): number =>
  Number(/\/Type \/Pages[^>]*\/Count (\d+)/s.exec(file.toString("latin1"))?.[1]);

describe("the PDFs AMPM prints (D-326)", () => {
  it("are PDFs that name themselves and hold no script", async () => {
    const file = (await made(rowsOf(2))).toString("latin1");
    expect(file.startsWith("%PDF-")).toBe(true);
    expect(file).toContain("/DisplayDocTitle true");
    for (const active of ["/JavaScript", "/OpenAction", "/EmbeddedFile"]) {
      expect(file).not.toContain(active);
    }
  });

  it("go on to as many pages as their rows need", async () => {
    expect(pagesIn(await made(rowsOf(2)))).toBe(1);
    expect(pagesIn(await made(rowsOf(60)))).toBe(4);
  });

  it("take a table's head to the next page with its first row", async () => {
    const sheet = new PdfSheet({ title: "A statement", madeOn: new Date(0), foot: "" });
    // Room for the head, and not for the row under it.
    while (sheet.fits(30)) sheet.y += 1;
    const text = vi.spyOn(sheet, "text");
    sheet.table({ columns: COLUMNS, rows: rowsOf(1) });
    expect(text.mock.calls.filter(([words]) => words === "What")).toHaveLength(1);
    expect(pagesIn(await sheet.finish())).toBe(2);
  });

  it("are the same file, to the byte, for the same words and day, and another for another day", async () => {
    const [one, again] = await Promise.all([made(rowsOf(3)), made(rowsOf(3))]);
    expect(one.equals(again)).toBe(true);
    const later = await made(rowsOf(3), new Date("2026-12-24T00:00:00Z"));
    expect(one.equals(later)).toBe(false);
  });

  it("set a name in Devanagari in the face that has it", () => {
    expect(fontFor("Mehendi", "body")).toBe("body");
    expect(fontFor("मेहंदी की रात", "body")).toBe("hindi");
    expect(fontFor("मेहंदी की रात", "display")).toBe("hindi");
  });
});
