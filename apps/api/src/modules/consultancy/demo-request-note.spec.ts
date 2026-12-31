import { describe, expect, it } from "vitest";

import { demoRequestNote } from "./demo-request-note.js";

const DETAILS = {
  dateFrom: "2027-02-14",
  dateTo: "2027-02-16",
  datesFlexible: true,
  guestEstimate: 300,
  roomsRequired: 120,
  budgetMin: null,
  budgetMax: null,
  functionsSummary: "Mehendi, sangeet",
  contactPreference: "WhatsApp",
  notesClient: "We would like a lake view.",
};

describe("demoRequestNote (D-250)", () => {
  it("says every hotel and all that was asked for", () => {
    const note = demoRequestNote({
      hotels: ["Lake Pavilion", "Rose Fort"],
      services: ["Availability check", "Site visit"],
      details: DETAILS,
    });
    expect(note).toMatch(/^Lake Pavilion, Rose Fort\. 14 to 16 February 2027 \(flexible\)\. /);
    expect(note).toContain("300 guests, 120 rooms. Functions: Mehendi, sangeet. ");
    expect(note).toContain("Help with: Availability check, Site visit. Prefers: WhatsApp. ");
    expect(note).toMatch(/Note: We would like a lake view\.$/);
  });

  it("leaves out what was not said", () => {
    const details = {
      ...DETAILS,
      datesFlexible: false,
      roomsRequired: null,
      functionsSummary: null,
      contactPreference: null,
      notesClient: null,
    };
    expect(demoRequestNote({ hotels: [], services: [], details })).toMatch(
      /^14 to 16 February 2027\. 300 guests\.$/,
    );
  });
});
