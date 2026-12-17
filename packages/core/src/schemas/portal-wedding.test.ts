import { describe, expect, it } from "vitest";

import { weddingDetailsRequest, weddingDetailsView } from "./portal-wedding";

const REQUEST = {
  brideName: "Priya",
  groomName: "Arjun",
  preferredLocations: "Udaipur or Jaipur",
  tentativeDateFrom: "2027-02-12",
  tentativeDateTo: "2027-02-14",
  contactPreference: "whatsapp",
};

describe("weddingDetailsRequest", () => {
  it("takes the couple, the places, the dates and how to reach them", () => {
    expect(weddingDetailsRequest.safeParse(REQUEST).success).toBe(true);
    const undated = { ...REQUEST, tentativeDateFrom: null, tentativeDateTo: null };
    expect(weddingDetailsRequest.safeParse(undated).success).toBe(true);
  });

  it("refuses a missing name, dates that run backwards, and a stray field", () => {
    expect(weddingDetailsRequest.safeParse({ ...REQUEST, brideName: " " }).success).toBe(false);
    const backwards = { ...REQUEST, tentativeDateTo: "2027-02-10" };
    expect(weddingDetailsRequest.safeParse(backwards).success).toBe(false);
    const endOnly = { ...REQUEST, tentativeDateFrom: null };
    expect(weddingDetailsRequest.safeParse(endOnly).success).toBe(false);
    expect(weddingDetailsRequest.safeParse({ ...REQUEST, internalNotes: "x" }).success).toBe(false);
  });
});

describe("weddingDetailsView", () => {
  it("is strict, so no internal account field reaches the client", () => {
    const view = { ...REQUEST, confirmedAt: null };
    expect(weddingDetailsView.safeParse(view).success).toBe(true);
    expect(weddingDetailsView.safeParse({ ...view, internalNotes: "x" }).success).toBe(false);
  });
});
