import { describe, expect, it } from "vitest";

import {
  WEDDING_CODE,
  WEDDING_VIEW_STATUSES,
  weddingCode,
  weddingProjectCreateRequest,
  weddingProjectListQuery,
  weddingProjectStatus,
  weddingProjectUpdateRequest,
} from "./wedding-projects";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const minimal = {
  accountId: ID,
  name: "  Aarav & Meera  ",
  dateFrom: "2027-02-14",
  dateTo: "2027-02-16",
  projectLeadUserId: ID,
};

describe("weddingCode (AC-06.1)", () => {
  it("is AMPM, the year it was created and its number, three digits at least", () => {
    expect(weddingCode(2026, 1)).toBe("AMPM-2026-001");
    expect(weddingCode(2027, 1204)).toBe("AMPM-2027-1204");
    expect(weddingCode(2026, 14)).toMatch(WEDDING_CODE);
  });

  it("refuses a year or a number that would make no code", () => {
    expect(() => weddingCode(26, 1)).toThrow();
    expect(() => weddingCode(2026, 0)).toThrow();
    expect(() => weddingCode(2026, 1.5)).toThrow();
  });
});

describe("weddingProjectCreateRequest (TW-31)", () => {
  it("needs the client, a name, the dates and the lead, and fills in the rest", () => {
    expect(weddingProjectCreateRequest.parse(minimal)).toEqual({
      ...minimal,
      name: "Aarav & Meera",
      datesTentative: true,
      destinationId: null,
      primaryHotelId: null,
      guestEstimate: null,
      timezone: "Asia/Kolkata",
      primaryServiceAgreementId: null,
    });
    for (const key of Object.keys(minimal)) {
      const without = Object.fromEntries(Object.entries(minimal).filter(([name]) => name !== key));
      expect(weddingProjectCreateRequest.safeParse(without).success).toBe(false);
    }
  });

  it("refuses the dates out of order on the last day, and allows one day", () => {
    const backwards = weddingProjectCreateRequest.safeParse({ ...minimal, dateTo: "2027-02-13" });
    expect(backwards.error?.issues[0]?.path).toEqual(["dateTo"]);
    const oneDay = { ...minimal, dateTo: minimal.dateFrom };
    expect(weddingProjectCreateRequest.safeParse(oneDay).success).toBe(true);
  });

  it("refuses a zone no clock has, and a field it does not know", () => {
    const zoned = { ...minimal, timezone: "Asia/Jaipur" };
    expect(weddingProjectCreateRequest.safeParse(zoned).success).toBe(false);
    const noted = { ...minimal, internalNotes: "Prefers calls" };
    expect(weddingProjectCreateRequest.safeParse(noted).success).toBe(false);
  });
});

describe("weddingProjectUpdateRequest", () => {
  it("keeps only what is sent, and an emptied note is none", () => {
    expect(weddingProjectUpdateRequest.parse({ guestEstimate: 200 })).toEqual({
      guestEstimate: 200,
    });
    expect(weddingProjectUpdateRequest.parse({ internalNotes: "  " })).toEqual({
      internalNotes: null,
    });
  });

  it("refuses an empty edit, what is fixed, and dates out of order", () => {
    for (const body of [
      {},
      { accountId: ID },
      { currency: "USD" },
      { status: "live" },
      { dateFrom: "2027-02-14", dateTo: "2027-02-13" },
    ]) {
      expect(weddingProjectUpdateRequest.safeParse(body).success).toBe(false);
    }
  });
});

describe("weddingProjectListQuery", () => {
  it("has every status in one view, so no wedding is missing from the list or in it twice", () => {
    const statuses = Object.values(WEDDING_VIEW_STATUSES).flat();
    expect([...statuses].sort()).toEqual([...weddingProjectStatus.options].sort());
  });

  it("takes a month as a year and a month", () => {
    expect(weddingProjectListQuery.safeParse({ month: "2027-02" }).success).toBe(true);
    for (const month of ["2027-13", "2027-2", "Feb 2027"]) {
      expect(weddingProjectListQuery.safeParse({ month }).success).toBe(false);
    }
  });
});
