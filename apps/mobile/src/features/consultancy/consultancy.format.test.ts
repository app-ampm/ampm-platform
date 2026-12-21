import {
  ENQUIRY_STEPS,
  enquiryBadge,
  enquiryChip,
  enquiryFacts,
  enquiryStep,
  formatPickedDay,
  milestoneStepStates,
  proposalDates,
} from "./consultancy.format";

describe("enquiry status chips", () => {
  it("maps the statuses onto Peacock Night's treatments", () => {
    expect(enquiryBadge.submitted).toEqual({ label: "Submitted", tone: "info" });
    expect(enquiryBadge.awaiting_hotel).toEqual({ label: "Awaiting hotel", tone: "warning" });
    expect(enquiryBadge.negotiating.tone).toBe("warning");
    expect(enquiryBadge.response_received.tone).toBe("success");
    expect(enquiryBadge.proposal_received.tone).toBe("success");
    expect(enquiryBadge.client_decision).toEqual({ label: "Your decision", tone: "danger" });
    expect(enquiryBadge.confirmed.tone).toBe("success");
    expect(enquiryBadge.closed.tone).toBe("neutral");
  });

  it("says what the client answered, not that it still waits for them (D-250)", () => {
    const answered = { status: "client_decision", outcome: null } as const;
    expect(enquiryChip({ ...answered, proposalAnswer: null }).label).toBe("Your decision");
    expect(enquiryChip({ ...answered, proposalAnswer: "accepted" })).toEqual({
      label: "Proposal accepted",
      tone: "success",
    });
    expect(enquiryChip({ ...answered, proposalAnswer: "revision_requested" }).label).toBe(
      "Revision requested",
    );
    expect(enquiryStep({ ...answered, proposalAnswer: "accepted" })).toBe(ENQUIRY_STEPS.length);
    expect(enquiryStep({ ...answered, proposalAnswer: "declined" })).toBe(4);
  });

  it("says how a closed enquiry closed", () => {
    expect(
      enquiryChip({ status: "closed", outcome: "no_availability", proposalAnswer: null }),
    ).toEqual({
      label: "Not available",
      tone: "neutral",
    });
    expect(enquiryChip({ status: "closed", outcome: "booked", proposalAnswer: null })).toEqual({
      label: "Booked",
      tone: "success",
    });
    expect(enquiryChip({ status: "closed", outcome: null, proposalAnswer: null })).toEqual(
      enquiryBadge.closed,
    );
    expect(enquiryChip({ status: "awaiting_hotel", outcome: null, proposalAnswer: null })).toEqual(
      enquiryBadge.awaiting_hotel,
    );
  });
});

describe("enquiryStep", () => {
  it("says the hotel replied, never that it is available: a full hotel replies too (D-261)", () => {
    const step = enquiryStep({
      status: "response_received",
      outcome: null,
      proposalAnswer: null,
    });
    expect(ENQUIRY_STEPS.find((_, index) => index === step)?.label).toBe("Hotel replied");
  });

  it("places each status on the five client steps, in the machine's order", () => {
    const at = (status: Parameters<typeof enquiryStep>[0]["status"]) =>
      enquiryStep({ status, outcome: null, proposalAnswer: null });
    expect(at("draft")).toBe(-1);
    expect(at("submitted")).toBe(0);
    expect(at("awaiting_hotel")).toBe(1);
    expect(at("response_received")).toBe(2);
    expect(at("negotiating")).toBe(2);
    expect(at("visit_scheduled")).toBe(2);
    expect(at("proposal_received")).toBe(3);
    expect(at("client_decision")).toBe(4);
    expect(at("confirmed")).toBe(ENQUIRY_STEPS.length);
  });

  it("shows every step done for a booking and no stepper for any other closing", () => {
    expect(enquiryStep({ status: "closed", outcome: "booked", proposalAnswer: null })).toBe(
      ENQUIRY_STEPS.length,
    );
    expect(
      enquiryStep({ status: "closed", outcome: "no_availability", proposalAnswer: null }),
    ).toBeNull();
    expect(
      enquiryStep({ status: "closed", outcome: "withdrawn", proposalAnswer: null }),
    ).toBeNull();
    expect(enquiryStep({ status: "closed", outcome: null, proposalAnswer: null })).toBeNull();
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

describe("dates", () => {
  it("puts an enquiry's stay on one data line, the month in capitals", () => {
    const stay = { dateFrom: "2027-02-12", dateTo: "2027-02-14", guestEstimate: 300 };
    expect(enquiryFacts({ ...stay, roomsRequired: 80, datesFlexible: true })).toBe(
      "12–14 FEB 2027 · 300 guests · 80 rooms · Flexible dates",
    );
    expect(
      enquiryFacts({ ...stay, guestEstimate: 1, roomsRequired: null, datesFlexible: false }),
    ).toBe("12–14 FEB 2027 · 1 guest");
  });

  it("adds the client's budget to the stay line when they gave one", () => {
    const stay = { dateFrom: "2027-02-12", dateTo: "2027-02-14", guestEstimate: 300 };
    const money = (minor: number) => ({ minor, currency: "INR" as const });
    const parts = enquiryFacts({
      ...stay,
      roomsRequired: null,
      datesFlexible: false,
      budgetMin: money(50_000_000),
      budgetMax: money(80_000_000),
    }).split(" · ");
    expect(parts).toHaveLength(3);
    expect(parts[2]).toMatch(/\d/);
  });

  it("dates a proposal by when it was shared and how long it holds", () => {
    expect(proposalDates({ sharedAt: null, validUntil: "2026-11-20" })).toBe(
      "Valid until 20 NOV 2026",
    );
    const sharedAt = new Date(2026, 10, 3, 14, 5).toISOString();
    expect(proposalDates({ sharedAt, validUntil: "2026-11-20" })).toBe(
      "Shared 3 NOV 2026 · Valid until 20 NOV 2026",
    );
    expect(proposalDates({ sharedAt: null, validUntil: null })).toBeNull();
  });

  it("dates a visit or a due date by the day staff picked, sent as midnight UTC", () => {
    expect(formatPickedDay("2027-01-31T00:00:00.000Z")).toBe("31 Jan 2027");
    expect(formatPickedDay("2027-01-20T23:30:00.000Z")).toBe("20 Jan 2027");
  });
});
