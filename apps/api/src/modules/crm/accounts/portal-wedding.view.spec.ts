import { describe, expect, it } from "vitest";

import type { LeadWedding, WeddingRow } from "./portal-wedding.repository.js";
import { toWeddingPatch, toWeddingView } from "./portal-wedding.view.js";

const EMPTY: WeddingRow = {
  name: "Sharma family",
  coupleNames: null,
  brideName: null,
  groomName: null,
  preferredLocations: null,
  tentativeDateFrom: null,
  tentativeDateTo: null,
  contactPreference: null,
  weddingDetailsAt: null,
};
const LEAD: LeadWedding = {
  tentativeDateFrom: new Date("2027-02-12T00:00:00.000Z"),
  tentativeDateTo: null,
  contactPreference: "email",
  destinationText: "Goa",
};
const NOW = new Date("2026-12-20T10:00:00.000Z");
const REQUEST = {
  brideName: "Priya",
  groomName: "Arjun",
  preferredLocations: "Goa",
  tentativeDateFrom: "2027-02-12",
  tentativeDateTo: null,
  contactPreference: "email" as const,
};

describe("toWeddingView", () => {
  it("fills what the account lacks from the enquiry until the client confirms", () => {
    expect(toWeddingView(EMPTY, LEAD)).toMatchObject({
      preferredLocations: "Goa",
      tentativeDateFrom: "2027-02-12",
      contactPreference: "email",
      confirmedAt: null,
    });
    const confirmed = { ...EMPTY, weddingDetailsAt: NOW };
    expect(toWeddingView(confirmed, LEAD)).toMatchObject({
      preferredLocations: null,
      contactPreference: null,
      confirmedAt: NOW.toISOString(),
    });
  });
});

describe("toWeddingPatch", () => {
  it("names the account after the couple and stamps the confirmation", () => {
    const patch = toWeddingPatch(EMPTY, REQUEST, NOW);
    expect(patch).toMatchObject({
      name: "Priya & Arjun",
      coupleNames: "Priya & Arjun",
      brideName: "Priya",
      tentativeDateFrom: new Date("2027-02-12T00:00:00.000Z"),
      weddingDetailsAt: NOW,
    });
    expect(patch).not.toHaveProperty("tentativeDateTo"); // already empty: not a change
  });

  it("writes only what changed on a second confirmation", () => {
    const saved: WeddingRow = {
      ...EMPTY,
      name: "Priya & Arjun",
      coupleNames: "Priya & Arjun",
      brideName: "Priya",
      groomName: "Arjun",
      preferredLocations: "Goa",
      tentativeDateFrom: new Date("2027-02-12T00:00:00.000Z"),
      contactPreference: "email",
      weddingDetailsAt: NOW,
    };
    const later = new Date("2026-12-21T10:00:00.000Z");
    const patch = toWeddingPatch(saved, { ...REQUEST, preferredLocations: "Goa or Kerala" }, later);
    expect(patch).toEqual({ preferredLocations: "Goa or Kerala", weddingDetailsAt: later });
  });
});
