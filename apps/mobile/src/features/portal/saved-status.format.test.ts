import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import { hotelFixture } from "../hotels/hotels.test-utils";
import { answerFirst, isAnswerDue, nextStep } from "./next-step";
import { answerDue, latestByHotel, savedStatus, yourHotelsTitle } from "./saved-status.format";
import { guestOptions, showHotelsLabel } from "../hotels/search.format";
import { preferredPlace } from "./use-venue-search";

const NOW = new Date("2026-11-06T09:00:00.000Z");
const HOTEL = hotelFixture({ id: ENQUIRY.hotelId });
const SAVED = { id: "s1", note: null, savedAt: "2026-11-02T06:30:00.000Z", hotel: HOTEL };

/** An enquiry whose proposal waits for the client until `answerBy`. */
const waitsUntil = (answerBy: string | null, id: string = ENQUIRY.id) => ({
  ...ENQUIRY,
  id,
  status: "client_decision" as const,
  proposalAnswer: null,
  answerBy,
});
const WITH_THE_HOTEL = { ...ENQUIRY, id: "asked", status: "awaiting_hotel" as const };

describe("where a saved hotel stands", () => {
  it("says it isn't asked yet without an enquiry", () => {
    expect(savedStatus(undefined, NOW)).toEqual({
      chip: { label: "Saved", tone: "info" },
      line: "Saved. We haven’t asked yet.",
    });
  });

  it("follows the enquiry to the proposal and the client's answer", () => {
    const at = (patch: Partial<typeof ENQUIRY>) =>
      savedStatus({ ...ENQUIRY, proposalAnswer: null, outcome: null, ...patch }, NOW);
    expect(at({ status: "awaiting_hotel", submittedAt: "2026-11-04T09:00:00.000Z" }).line).toBe(
      "We asked on 4 Nov.",
    );
    expect(at({ status: "response_received" }).chip.label).toBe("Available");
    // The hotel's proposal is with AMPM, who write it up: nothing for the client to answer yet.
    expect(at({ status: "proposal_received" })).toEqual({
      chip: { label: "Available", tone: "success" },
      line: "They have your dates. We’re writing up their proposal.",
    });
    expect(at({ status: "client_decision", proposalAnswer: "accepted" }).chip.label).toBe(
      "Accepted",
    );
    expect(at({ status: "confirmed" }).chip.label).toBe("Booked");
    expect(at({ status: "closed", outcome: "no_availability" }).chip.label).toBe("Not free");
  });

  it("marks a proposal that waits in gold, with the day to decide by, and never as done", () => {
    const gold = { label: "Proposal", tone: "danger", icon: "clock" };
    expect(savedStatus(waitsUntil("2027-01-05"), NOW)).toEqual({
      chip: gold,
      line: "They have your dates. Read the proposal and decide by 5\u00A0Jan.",
    });
    expect(savedStatus(waitsUntil(null), NOW)).toEqual({
      chip: gold,
      line: "They have your dates. A proposal is ready.",
    });
  });

  it("says an offer whose day is over can only be asked for again (D-282)", () => {
    expect(savedStatus(waitsUntil("2026-11-05"), NOW)).toEqual({
      chip: { label: "Expired", tone: "neutral" },
      line: "The hotel held its price until 5 Nov. We can ask for a new one.",
    });
  });

  it("reads the latest enquiry to a hotel", () => {
    const old = { ...ENQUIRY, id: "old", createdAt: "2026-10-01T09:00:00.000Z" };
    const late = { ...ENQUIRY, id: "late", createdAt: "2026-11-01T09:00:00.000Z" };
    expect(latestByHotel([late, old]).get(ENQUIRY.hotelId)?.id).toBe("late");
  });

  it("counts the hotels in words", () => {
    expect([1, 2, 3, 4].map(yourHotelsTitle)).toEqual([
      "Your hotel",
      "Your two",
      "Your three",
      "Your hotels",
    ]);
  });
});

describe("what needs the client's answer", () => {
  it("is due until the end of its last day, or until they answer", () => {
    expect(answerDue(waitsUntil("2027-01-05"), NOW)).toBe("Needs your answer by 5\u00A0Jan");
    expect(answerDue(waitsUntil("2026-11-06"), NOW)).toBe("Needs your answer by 6\u00A0Nov");
    expect(answerDue(waitsUntil(null), NOW)).toBe("Needs your answer");
    expect(answerDue(waitsUntil("2026-11-05"), NOW)).toBeNull();
    expect(answerDue({ ...waitsUntil(null), proposalAnswer: "accepted" }, NOW)).toBeNull();
    expect(answerDue(WITH_THE_HOTEL, NOW)).toBeNull();
    expect(isAnswerDue(waitsUntil("2026-11-05"), NOW)).toBe(false);
  });

  it("comes first, the soonest day before a later one, and the rest stays as it was", () => {
    const newestFirst = [
      WITH_THE_HOTEL,
      waitsUntil("2026-11-05", "over"),
      waitsUntil(null, "no day"),
      waitsUntil("2027-01-05", "later"),
      { ...WITH_THE_HOTEL, id: "asked before" },
      waitsUntil("2026-11-20", "sooner"),
    ];
    const order = answerFirst(newestFirst, NOW).map((enquiry) => enquiry.id);
    expect(order).toEqual(["sooner", "later", "no day", "asked", "over", "asked before"]);
  });
});

describe("the next step", () => {
  it("is the proposal that waits, before anything else", () => {
    const waiting = waitsUntil("2027-01-05");
    expect(nextStep([SAVED], [waiting], true, NOW)).toEqual({
      kind: "proposal",
      enquiry: waiting,
      hotelName: HOTEL.name,
      others: 0,
    });
  });

  it("is the one to answer soonest, and counts the others", () => {
    const soonest = waitsUntil("2026-11-20", "sooner");
    const enquiries = [
      waitsUntil("2026-11-05", "over"),
      waitsUntil("2027-01-05", "later"),
      soonest,
    ];
    expect(nextStep([SAVED], enquiries, true, NOW)).toMatchObject({ enquiry: soonest, others: 1 });
  });

  it("is still an offer whose day is over, once nothing can be answered", () => {
    const over = waitsUntil("2026-11-05");
    expect(nextStep([SAVED], [WITH_THE_HOTEL, over], true, NOW)).toMatchObject({
      kind: "proposal",
      enquiry: over,
      others: 0,
    });
  });

  it("is to save, then to ask, then nothing while the hotels answer", () => {
    expect(nextStep([], [], true, NOW)).toEqual({ kind: "save" });
    expect(nextStep([SAVED], [], true, NOW)).toEqual({ kind: "ask", hotelIds: [HOTEL.id] });
    expect(nextStep([SAVED], [], false, NOW)).toBeNull();
    for (const status of ["awaiting_hotel", "proposal_received"] as const)
      expect(
        nextStep([SAVED], [{ ...ENQUIRY, status, proposalAnswer: null }], true, NOW),
      ).toBeNull();
  });
});

describe("the home's search", () => {
  const place = (id: string, name: string) => ({
    ...HOTEL.destination,
    id,
    name,
    hotelCount: 3,
  });

  it("starts from the first place the client named that AMPM has hotels in", () => {
    const places = [place("goa", "Goa"), place("udr", "Udaipur")];
    expect(preferredPlace(places, { preferredLocations: "Udaipur or Goa" })).toBe("udr");
    expect(preferredPlace(places, { preferredLocations: "Paris" })).toBeNull();
    expect(preferredPlace(places, undefined)).toBeNull();
  });

  it("offers the number the client told AMPM among the round ones", () => {
    expect(guestOptions(250).map((option) => option.label)).toEqual([
      "Any number",
      "About 100",
      "About 200",
      "About 250",
      "About 300",
      "About 500",
      "About 800",
    ]);
  });

  it("counts what it would show, and says nothing of an empty answer", () => {
    expect(showHotelsLabel({ count: 14, hasMore: false })).toBe("Show 14 hotels");
    expect(showHotelsLabel({ count: 50, hasMore: true })).toBe("Show 50+ hotels");
    expect(showHotelsLabel({ count: 0, hasMore: false })).toBe("Show hotels");
    expect(showHotelsLabel(null)).toBe("Show hotels");
  });
});
