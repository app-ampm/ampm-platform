import {
  ENQUIRY_STEPS,
  agreementBadge,
  enquiryFacts,
  enquiryStep,
  eventLabel,
  formatPickedDay,
  guestsLabel,
  milestoneStepStates,
  proposalBadge,
  proposalDates,
} from "./consultancy.format";

describe("chips on what the client answers", () => {
  it("is gold while it waits for them, and says what they answered after", () => {
    expect(proposalBadge.shared).toEqual({ label: "Waiting for you", tone: "danger" });
    expect(proposalBadge.revision_requested).toEqual({ label: "Changes asked", tone: "warning" });
    expect(proposalBadge.accepted).toEqual({ label: "Accepted", tone: "success" });
    expect(proposalBadge.declined.tone).toBe("neutral");
    expect(proposalBadge.superseded.label).toBe("Replaced");
    expect(agreementBadge.sent).toEqual({ label: "Waiting for you", tone: "danger" });
    // Accepted, though AMPM has yet to start it.
    expect(agreementBadge.accepted).toEqual({ label: "Accepted", tone: "warning" });
  });
});

describe("enquiryStep", () => {
  const at = (status: Parameters<typeof enquiryStep>[0]["status"]) =>
    enquiryStep({ status, outcome: null, proposalAnswer: null });

  it("says the hotel answered, never that it is available: a full hotel replies too (D-261)", () => {
    const answered = ENQUIRY_STEPS.slice(0, at("response_received") ?? 0);
    expect(answered.at(-1)?.label).toBe("Answer");
  });

  it("places each status on the five client steps, in the machine's order", () => {
    expect(ENQUIRY_STEPS.map(({ label }) => label)).toEqual([
      "Asked",
      "Hotel checking",
      "Answer",
      "Proposal",
      "Your yes",
    ]);
    expect(at("draft")).toBe(-1);
    expect(at("submitted")).toBe(1);
    expect(at("awaiting_hotel")).toBe(1);
    expect(at("response_received")).toBe(3);
    expect(at("negotiating")).toBe(3);
    expect(at("visit_scheduled")).toBe(3);
    expect(at("proposal_received")).toBe(3);
    expect(at("client_decision")).toBe(4);
    expect(at("confirmed")).toBe(ENQUIRY_STEPS.length);
  });

  it("asks nothing more of a client who said yes, and still waits for one who did not (D-250)", () => {
    const answered = { status: "client_decision", outcome: null } as const;
    expect(enquiryStep({ ...answered, proposalAnswer: "accepted" })).toBe(ENQUIRY_STEPS.length);
    expect(enquiryStep({ ...answered, proposalAnswer: "declined" })).toBe(4);
  });

  it("shows every step done for a booking and no steps for any other closing", () => {
    const closed = { status: "closed", proposalAnswer: null } as const;
    expect(enquiryStep({ ...closed, outcome: "booked" })).toBe(ENQUIRY_STEPS.length);
    expect(enquiryStep({ ...closed, outcome: "no_availability" })).toBeNull();
    expect(enquiryStep({ ...closed, outcome: "withdrawn" })).toBeNull();
    expect(enquiryStep({ ...closed, outcome: null })).toBeNull();
  });
});

describe("milestoneStepStates", () => {
  it("marks done ones done, the first open one and every overdue one current", () => {
    expect(milestoneStepStates(["done", "pending", "pending"])).toEqual([
      "done",
      "current",
      "upcoming",
    ]);
    expect(milestoneStepStates(["done", "pending", "overdue"])).toEqual([
      "done",
      "current",
      "current",
    ]);
    expect(milestoneStepStates(["cancelled", "done"])).toEqual(["upcoming", "done"]);
  });
});

describe("the facts of an enquiry", () => {
  const stay = { dateFrom: "2027-02-12", dateTo: "2027-02-14", guestEstimate: 300 };

  it("puts the stay on one line, as in a sentence", () => {
    expect(enquiryFacts({ ...stay, roomsRequired: 80, datesFlexible: true })).toBe(
      "12 to 14 February 2027, 300 guests, 80 rooms, flexible dates",
    );
    expect(
      enquiryFacts({ ...stay, guestEstimate: 1, roomsRequired: null, datesFlexible: false }),
    ).toBe("12 to 14 February 2027, 1 guest");
    expect(guestsLabel(1200)).toBe("1,200 guests");
  });

  it("adds the client's budget to the line when they gave one", () => {
    const money = (minor: number) => ({ minor, currency: "INR" as const });
    const facts = { ...stay, roomsRequired: null, datesFlexible: false };
    expect(
      enquiryFacts({ ...facts, budgetMin: money(50_000_000), budgetMax: money(80_000_000) }),
    ).toBe("12 to 14 February 2027, 300 guests, ₹5,00,000–₹8,00,000");
    expect(enquiryFacts({ ...facts, budgetMin: null, budgetMax: money(80_000_000) })).toBe(
      "12 to 14 February 2027, 300 guests, ₹8,00,000",
    );
  });

  it("dates a proposal by when it was shared and how long it holds", () => {
    expect(proposalDates({ sharedAt: null, validUntil: "2026-11-20" })).toBe(
      "Valid until 20 November 2026",
    );
    const sharedAt = new Date(2026, 10, 3, 14, 5).toISOString();
    expect(proposalDates({ sharedAt, validUntil: "2026-11-20" })).toBe(
      "Shared 3 November 2026, valid until 20 November 2026",
    );
    expect(proposalDates({ sharedAt: null, validUntil: null })).toBeNull();
  });

  it("dates a visit or a due date by the day staff picked, sent as midnight UTC", () => {
    expect(formatPickedDay("2027-01-31T00:00:00.000Z")).toBe("31 January 2027");
    expect(formatPickedDay("2027-01-20T23:30:00.000Z")).toBe("20 January 2027");
  });

  it("names what happened, and an event it does not know in its own words", () => {
    expect(eventLabel("hotel_response")).toBe("Hotel responded");
    expect(eventLabel("rate_hold")).toBe("rate hold");
  });
});
