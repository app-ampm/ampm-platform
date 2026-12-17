import { describe, expect, it } from "vitest";

import { assistanceRequest } from "./assistance-requests.js";
import { conversationCreate } from "./chat.js";

const HOTEL_A = "4d1f6c1e-8a0b-4c39-9a5e-1f2b3c4d5e6f";
const HOTEL_B = "5e2a7d2f-9b1c-4d4a-8b6f-2a3b4c5d6e7f";
const details = { dateFrom: "2027-02-14", dateTo: "2027-02-16", guestEstimate: 120 };
const valid = { hotelIds: [HOTEL_A, HOTEL_B], services: ["negotiation"], details };

describe("assistanceRequest (W5 slice 5c)", () => {
  it("accepts several hotels with defaults filled in", () => {
    const parsed = assistanceRequest.parse(valid);
    expect(parsed.asDraft).toBe(false);
    expect(parsed.details).toMatchObject({
      datesFlexible: false,
      budgetMin: null,
      notesClient: null,
    });
  });

  it("refuses a repeated hotel or service, no hotel, no service and an unknown service", () => {
    expect(assistanceRequest.safeParse({ ...valid, hotelIds: [HOTEL_A, HOTEL_A] }).success).toBe(
      false,
    );
    expect(assistanceRequest.safeParse({ ...valid, hotelIds: [] }).success).toBe(false);
    expect(assistanceRequest.safeParse({ ...valid, services: [] }).success).toBe(false);
    expect(
      assistanceRequest.safeParse({ ...valid, services: ["negotiation", "negotiation"] }).success,
    ).toBe(false);
    expect(assistanceRequest.safeParse({ ...valid, services: ["massage"] }).success).toBe(false);
  });

  it("keeps the shared date and budget rules", () => {
    const backwards = { ...details, dateFrom: "2027-02-20" };
    expect(assistanceRequest.safeParse({ ...valid, details: backwards }).success).toBe(false);
    const budget = {
      ...details,
      budgetMin: { minor: 500_000_00, currency: "INR" },
      budgetMax: { minor: 100_000_00, currency: "INR" },
    };
    expect(assistanceRequest.safeParse({ ...valid, details: budget }).success).toBe(false);
  });
});

describe("conversationCreate about a destination", () => {
  const base = { subject: "Help me choose", body: "Feb, 120 guests" };

  it("takes a destination alone, never with a hotel or an enquiry", () => {
    expect(conversationCreate.safeParse({ ...base, destinationId: HOTEL_A }).success).toBe(true);
    expect(
      conversationCreate.safeParse({ ...base, destinationId: HOTEL_A, hotelId: HOTEL_B }).success,
    ).toBe(false);
  });
});
