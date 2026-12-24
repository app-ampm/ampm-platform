import { describe, expect, it } from "vitest";

import { DOCUMENT_TYPE_RULES } from "./document-types";
import { familyFile, programmeFileRequest } from "./family-files";
import {
  FAMILY_FILE_TYPES,
  familyFileUploadQuery,
  WEDDING_FILE_TYPES,
  weddingFile,
  weddingFileShelf,
  weddingFileUploadQuery,
} from "./wedding-files";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const VERSION = {
  id: ID,
  versionNumber: 2,
  title: "Where everyone sits",
  mimeType: "application/pdf",
  sizeBytes: 2_048,
  addedAt: "2026-12-23T06:30:00.000Z",
  addedBy: "Meera",
};

describe("a wedding's files (D-339)", () => {
  it("are looked for by the record they are on, or by what they are", () => {
    expect(weddingFileShelf({ source: "wedding", type: "floor_plan" })).toBe("plans");
    expect(weddingFileShelf({ source: "wedding", type: "contract" })).toBe("contracts");
    expect(weddingFileShelf({ source: "wedding", type: "guest_list" })).toBe("others");
    expect(weddingFileShelf({ source: "bill", type: "invoice" })).toBe("invoices");
    // A quote is kept as "other": what it is on says where it goes.
    expect(weddingFileShelf({ source: "vendor_quote", type: "other" })).toBe("offers");
  });

  it("are added by the team as any kind a wedding keeps, and by the family as fewer", () => {
    const query = { type: "floor_plan", title: "  Seats  " };
    expect(weddingFileUploadQuery.parse(query).title).toBe("Seats");
    expect(familyFileUploadQuery.safeParse(query).success).toBe(false);
    expect(familyFileUploadQuery.safeParse({ type: "other", title: " " }).success).toBe(false);
    for (const type of ["invoice", "calendar", "bank_details"]) {
      expect(weddingFileUploadQuery.safeParse({ type, title: "Seats" }).success).toBe(false);
    }
    expect(WEDDING_FILE_TYPES).toEqual(expect.arrayContaining([...FAMILY_FILE_TYPES]));
  });

  it("are never a calendar somebody sent: only AMPM writes one", () => {
    for (const type of WEDDING_FILE_TYPES) expect(DOCUMENT_TYPE_RULES[type].ics).toBeUndefined();
    expect(DOCUMENT_TYPE_RULES.calendar).toEqual({ ics: 1024 * 1024 });
  });

  it("carry no amount to the team's list, and none of a supplier's to the family", () => {
    const file = { ...VERSION, source: "invoice", type: "invoice", byFamily: false };
    const whole = { ...file, about: null, familyVersion: null, earlier: [] };
    expect(weddingFile.safeParse(whole).success).toBe(true);
    expect(weddingFile.safeParse({ ...whole, amount: 5 }).success).toBe(false);
    const { versionNumber: _version, ...theirs } = VERSION;
    const own = { ...theirs, type: "other", asks: null };
    expect(familyFile.safeParse({ ...own, source: "wedding" }).success).toBe(true);
    for (const source of ["bill", "vendor_quote"]) {
      expect(familyFile.safeParse({ ...own, source }).success).toBe(false);
    }
  });

  it("have the programme of one function, or of every one, as a file", () => {
    expect(programmeFileRequest.safeParse({ as: "pdf", functionId: ID }).success).toBe(true);
    expect(programmeFileRequest.safeParse({ as: "calendar", functionId: null }).success).toBe(true);
    expect(programmeFileRequest.safeParse({ as: "xlsx", functionId: null }).success).toBe(false);
  });
});
