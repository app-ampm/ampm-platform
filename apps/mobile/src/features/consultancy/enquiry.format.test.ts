import type { HotelEnquiryEventClientView } from "@ampm/core";

import { ENQUIRY, ENQUIRY_DETAIL } from "./consultancy.fixtures";
import {
  askedFor,
  enquiryHistory,
  enquiryLine,
  isSettled,
  latestMessage,
  statusSentences,
  stayLine,
} from "./enquiry.format";

const NOW = new Date("2026-12-21T06:30:00.000Z");
const inr = (minor: number) => ({ minor, currency: "INR" as const });

const event = (
  id: string,
  eventType: HotelEnquiryEventClientView["eventType"],
  summary: string | null,
): HotelEnquiryEventClientView => ({
  id,
  eventType,
  occurredAt: "2026-11-03T10:00:00.000Z",
  summary,
});

describe("an enquiry in a line", () => {
  it("leaves the year out while it can only mean the coming one", () => {
    expect(enquiryLine(ENQUIRY, NOW)).toBe("12 to 14 February, 300 guests, 80 rooms");
    const later = { ...ENQUIRY, dateFrom: "2028-02-12", dateTo: "2028-02-14" };
    expect(enquiryLine(later, NOW)).toBe("12 to 14 February 2028, 300 guests, 80 rooms");
  });

  it("says one of each, and nothing of rooms nobody named", () => {
    expect(enquiryLine({ ...ENQUIRY, guestEstimate: 1, roomsRequired: 1 }, NOW)).toBe(
      "12 to 14 February, 1 guest, 1 room",
    );
    expect(enquiryLine({ ...ENQUIRY, roomsRequired: null }, NOW)).toBe(
      "12 to 14 February, 300 guests",
    );
  });

  it("settles once booked or closed, not while the client still decides", () => {
    expect(isSettled({ status: "confirmed" })).toBe(true);
    expect(isSettled({ status: "closed" })).toBe(true);
    expect(isSettled({ status: "client_decision" })).toBe(false);
  });
});

describe("what has happened to it", () => {
  const events = [
    event("e2", "status_change", null),
    event("e1", "hotel_response", "The lawn is free."),
  ];

  it("reads AMPM's last words, past a change that says nothing", () => {
    expect(latestMessage(events)?.id).toBe("e1");
    expect(latestMessage([])).toBeUndefined();
  });

  it("doesn't read the client's own answer back as AMPM's words", () => {
    const answer = event("e3", "proposal", "Changes asked for on proposal version 1");
    expect(latestMessage([answer, ...events])?.id).toBe("e1");
  });

  it("puts each beside its day, in the order it came", () => {
    expect(enquiryHistory(events, NOW)).toEqual([
      { key: "e2", label: "3 Nov", title: "Status changed", detail: undefined },
      { key: "e1", label: "3 Nov", title: "Hotel responded", detail: "The lawn is free." },
    ]);
  });

  it("says what changed, and what they answered to a proposal", () => {
    const history = enquiryHistory(
      [
        event("e2", "proposal", "Changes asked for on proposal version 1"),
        event("e1", "status_change", "Proposal version 1 is ready to read"),
      ],
      NOW,
    );
    expect(history.map(({ title, detail }) => [title, detail])).toEqual([
      ["Answer on the proposal", "Changes asked for on proposal version 1"],
      ["Proposal version 1 is ready to read", undefined],
    ]);
  });
});

describe("the words under an enquiry's name", () => {
  it("writes the stay in full on its own page", () => {
    expect(stayLine(ENQUIRY_DETAIL)).toBe("12 to 14 February 2027, for 300 guests");
  });

  it("sets the first sentence of where it stands apart from the rest", () => {
    expect(statusSentences("They have your dates. Your visit is booked.")).toEqual({
      first: "They have your dates.",
      rest: "Your visit is booked.",
    });
    expect(statusSentences("Booked for your dates.")).toEqual({
      first: "Booked for your dates.",
      rest: "",
    });
  });
});

describe("what the client asked for", () => {
  const rows = (patch: Partial<typeof ENQUIRY_DETAIL>, help: readonly string[] = []) =>
    askedFor({ ...ENQUIRY_DETAIL, ...patch }, help);

  it("has a row for each thing they said and none for what they left out", () => {
    expect(rows({}).map(({ key }) => key)).toEqual(["dates", "guests", "functions"]);
    expect(rows({ functionsSummary: null }).map(({ key }) => key)).toEqual(["dates", "guests"]);
  });

  it("says that the dates can move, the help by name, and their note", () => {
    const all = rows({ datesFlexible: true, notesClient: "Two wheelchairs." }, [
      "check availability",
      "negotiate rates",
    ]);
    expect(all).toContainEqual({
      key: "dates",
      label: "Nights",
      value: "12 to 14 February 2027, and you can move by a few days",
    });
    expect(all).toContainEqual({
      key: "help",
      label: "Help with",
      value: "Check availability, negotiate rates",
    });
    expect(all).toContainEqual({ key: "note", label: "Your note", value: "Two wheelchairs." });
  });

  it("writes the budget as a range, or the one amount they gave", () => {
    const budget = (budgetMin: number | null, budgetMax: number | null) =>
      rows({
        budgetMin: budgetMin === null ? null : inr(budgetMin),
        budgetMax: budgetMax === null ? null : inr(budgetMax),
      }).find(({ key }) => key === "budget")?.value;
    expect(budget(50_000_000, 80_000_000)).toBe("₹5,00,000 to ₹8,00,000");
    expect(budget(80_000_000, 80_000_000)).toBe("₹8,00,000");
    expect(budget(50_000_000, null)).toBe("₹5,00,000");
    expect(budget(null, null)).toBeUndefined();
  });
});
