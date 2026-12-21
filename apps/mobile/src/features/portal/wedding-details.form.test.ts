import {
  draftOf,
  stillNeeded,
  toWeddingRequest,
  weddingErrors,
  type WeddingDraft,
} from "./wedding-details.form";

const DRAFT: WeddingDraft = {
  brideName: "Priya",
  groomName: "Arjun",
  preferredLocations: "Udaipur",
  dateFrom: "",
  dateTo: "",
  contactPreference: "whatsapp",
};

describe("the Your wedding form (D-218)", () => {
  it("starts from what AMPM already holds", () => {
    expect(draftOf(undefined).brideName).toBe("");
    const view = {
      brideName: null,
      groomName: null,
      preferredLocations: "Goa",
      tentativeDateFrom: "2027-02-12",
      tentativeDateTo: null,
      contactPreference: "email" as const,
      confirmedAt: null,
    };
    expect(draftOf(view)).toMatchObject({ preferredLocations: "Goa", dateFrom: "2027-02-12" });
  });

  it("makes a request once the couple, the place and the contact are given", () => {
    expect(toWeddingRequest(DRAFT)).toEqual({
      brideName: "Priya",
      groomName: "Arjun",
      preferredLocations: "Udaipur",
      tentativeDateFrom: null,
      tentativeDateTo: null,
      contactPreference: "whatsapp",
    });
    expect(toWeddingRequest({ ...DRAFT, contactPreference: "" })).toBeNull();
    expect(toWeddingRequest({ ...DRAFT, groomName: " " })).toBeNull();
  });

  it("names what is still needed while the button waits (D-250)", () => {
    expect(stillNeeded(DRAFT)).toBeNull();
    expect(stillNeeded({ ...DRAFT, groomName: " ", contactPreference: "" })).toBe(
      "Still needed: the groom’s name, the best way to reach you.",
    );
  });

  it("flags dates that are not real, missing a start, or running backwards", () => {
    expect(weddingErrors(DRAFT)).toEqual({});
    expect(weddingErrors({ ...DRAFT, dateFrom: "12/02/2027" }).dateFrom).toMatch(/whole date/);
    expect(weddingErrors({ ...DRAFT, dateTo: "2027-02-14" })).toEqual({
      dateFrom: "Give the first date too.",
    });
    expect(weddingErrors({ ...DRAFT, dateFrom: "2027-02-14", dateTo: "2027-02-12" })).toEqual({
      dateTo: "The last date is before the first.",
    });
  });

  it("takes a day from today on, and leaves alone the dates it already held (D-268)", () => {
    const past = { ...DRAFT, dateFrom: "2020-02-12", dateTo: "2020-02-14" };
    expect(weddingErrors(past)).toEqual({
      dateFrom: "This day has passed. Enter today or a later day.",
    });
    expect(weddingErrors(past, past)).toEqual({});
    expect(weddingErrors({ ...past, dateTo: "2020-02-15" }, past).dateFrom).toBeTruthy();
  });
});
