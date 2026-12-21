import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import { hotelFixture } from "../hotels/hotels.test-utils";
import { nextStep } from "./next-step";
import { latestByHotel, savedStatus, yourHotelsTitle } from "./saved-status.format";
import { guestOptions, showHotelsLabel } from "../hotels/search.format";
import { preferredPlace } from "./use-venue-search";

const NOW = new Date("2026-11-06T09:00:00.000Z");
const HOTEL = hotelFixture({ id: ENQUIRY.hotelId });
const SAVED = { id: "s1", note: null, savedAt: "2026-11-02T06:30:00.000Z", hotel: HOTEL };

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
    expect(at({ status: "client_decision" }).chip.label).toBe("Proposal");
    expect(at({ status: "client_decision", proposalAnswer: "accepted" }).chip.label).toBe(
      "Accepted",
    );
    expect(at({ status: "confirmed" }).chip.label).toBe("Booked");
    expect(at({ status: "closed", outcome: "no_availability" }).chip.label).toBe("Not free");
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

describe("the next step", () => {
  const waiting = { ...ENQUIRY, status: "client_decision" as const, proposalAnswer: null };

  it("is the proposal that waits, before anything else", () => {
    expect(nextStep([SAVED], [waiting], true)).toEqual({
      kind: "proposal",
      enquiry: waiting,
      hotelName: HOTEL.name,
    });
  });

  it("is to save, then to ask, then nothing while the hotels answer", () => {
    expect(nextStep([], [], true)).toEqual({ kind: "save" });
    expect(nextStep([SAVED], [], true)).toEqual({ kind: "ask", hotelIds: [HOTEL.id] });
    expect(nextStep([SAVED], [], false)).toBeNull();
    for (const status of ["awaiting_hotel", "proposal_received"] as const)
      expect(nextStep([SAVED], [{ ...ENQUIRY, status, proposalAnswer: null }], true)).toBeNull();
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
