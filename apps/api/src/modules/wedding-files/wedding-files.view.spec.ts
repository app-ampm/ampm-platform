import { describe, expect, it } from "vitest";

import type { DocumentRow } from "../documents/documents.repository.js";
import { familyCopyOf, keptFiles } from "./wedding-file.types.js";
import {
  newestFirst,
  toFamilyFile,
  toFamilyPaper,
  toPaperFile,
  toWeddingFile,
  type Authors,
} from "./wedding-files.view.js";
import type { FiledPaper } from "./wedding-papers.service.js";

const row = (over: Partial<DocumentRow> = {}): DocumentRow => ({
  id: "d-1",
  ownerType: "wedding_file",
  ownerId: "p-1",
  documentType: "floor_plan",
  title: "Where everyone sits",
  mimeType: "application/pdf",
  sizeBytes: 2_048,
  versionNumber: 1,
  previousVersionId: null,
  visibility: "internal",
  uploadedBy: "u-pm",
  createdAt: new Date("2026-12-20T06:30:00.000Z"),
  ...over,
});
const FIRST = row({ visibility: "client" });
const SECOND = row({ id: "d-2", versionNumber: 2, previousVersionId: "d-1" });
const AUTHORS: Authors = new Map([
  ["u-pm", { name: "Meera", isClient: false }],
  ["u-k", { name: "Kiara", isClient: true }],
]);
const paper = (over: Partial<FiledPaper>): FiledPaper => ({
  documentId: "d-9",
  owner: { ownerType: "invoice", ownerId: "i-1" },
  source: "invoice",
  about: null,
  isWithFamily: true,
  asks: { amount: { minor: 500, currency: "INR" }, dueDate: "2027-01-10", isPaid: false },
  document: row({ id: "d-9", documentType: "invoice" }),
  ...over,
});

describe("a file kept with a wedding (D-339)", () => {
  it("is the family's in the newest copy AMPM shared, whatever came after it", () => {
    const [file] = keptFiles([{ latest: SECOND, earlier: [FIRST] }]);
    if (!file) throw new Error("it is a file");
    expect(familyCopyOf(file)?.id).toBe("d-1");
    expect(toWeddingFile(file, AUTHORS)).toMatchObject({
      id: "d-2",
      byFamily: false,
      familyVersion: 1,
      addedBy: "Meera",
      earlier: [{ id: "d-1", versionNumber: 1 }],
    });
    expect(familyCopyOf({ latest: SECOND, earlier: [] })).toBeNull();
  });

  it("is left out when it is of a kind no wedding keeps", () => {
    const paid = row({ documentType: "bank_details" });
    expect(keptFiles([{ latest: paid, earlier: [] }])).toEqual([]);
  });

  it("names whoever of the family sent it, and nobody of AMPM", () => {
    expect(toFamilyFile(row({ uploadedBy: "u-k" }), AUTHORS).addedBy).toBe("Kiara");
    expect(toFamilyFile(row(), AUTHORS).addedBy).toBeNull();
    expect(toFamilyFile(row({ uploadedBy: null }), AUTHORS).addedBy).toBeNull();
  });
});

describe("the file of a record (D-339)", () => {
  it("has no amount for the team, and says what it asks to the family", () => {
    expect(toPaperFile(paper({}), AUTHORS)).toMatchObject({ source: "invoice", familyVersion: 1 });
    expect(toPaperFile(paper({}), AUTHORS)).not.toHaveProperty("asks");
    expect(toFamilyPaper(paper({}))).toMatchObject([
      { source: "invoice", asks: { isPaid: false } },
    ]);
  });

  it("is never the family's when it is a supplier's, whoever says so", () => {
    for (const source of ["bill", "vendor_quote"] as const) {
      expect(toFamilyPaper(paper({ source }))).toEqual([]);
    }
  });
});

it("puts the newest first, whatever each hangs on", () => {
  const at = (id: string, addedAt: string) => ({ id, addedAt });
  const files = [at("a", "2026-12-20"), at("b", "2026-12-22"), at("c", "2026-12-20")];
  expect(newestFirst(files).map(({ id }) => id)).toEqual(["b", "c", "a"]);
});
