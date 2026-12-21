import { EMPTY_REQUEST_DRAFT } from "./new-request.form";
import {
  helpMeChooseMessage,
  hotelIdsFrom,
  initialTarget,
  othersSummary,
  serviceNames,
  stepAfter,
  stepComplete,
  toAssistanceRequest,
  toggleHotel,
  type AssistanceWizardState,
} from "./assistance-request.form";

const DRAFT = {
  ...EMPTY_REQUEST_DRAFT,
  dateFrom: "2099-02-14",
  dateTo: "2099-02-16",
  guests: "120",
};
const STATE: AssistanceWizardState = {
  target: { kind: "hotels", hotelIds: ["h1", "h2"] },
  services: ["availability_check"],
  draft: DRAFT,
};

describe("assistance request helpers", () => {
  it("reads hotel ids from the route once each, capped at six", () => {
    expect(hotelIdsFrom("a,b,a", "c")).toEqual(["a", "b", "c"]);
    expect(hotelIdsFrom(undefined, undefined)).toEqual([]);
    expect(hotelIdsFrom("1,2,3,4,5,6,7")).toHaveLength(6);
  });

  it("starts on help me choose only with a destination and no hotel", () => {
    expect(initialTarget([], "d1")).toEqual({ kind: "choose", destinationId: "d1" });
    expect(initialTarget(["h1"], "d1")).toEqual({ kind: "hotels", hotelIds: ["h1"] });
  });

  it("adds and removes a hotel, never past six", () => {
    expect(toggleHotel(["a"], "a")).toEqual([]);
    expect(toggleHotel(["1", "2", "3", "4", "5", "6"], "7")).toHaveLength(6);
  });

  it("holds the step moves to the four steps", () => {
    expect(stepAfter(0, -1)).toBe(0);
    expect(stepAfter(3, 1)).toBe(3);
    expect(stepAfter(1, 1)).toBe(2);
  });

  it("builds the request only when every step is complete", () => {
    expect(toAssistanceRequest(STATE, true)).toMatchObject({
      hotelIds: ["h1", "h2"],
      services: ["availability_check"],
      details: { dateFrom: "2099-02-14", guestEstimate: 120, roomsRequired: null },
      asDraft: true,
    });
    expect(toAssistanceRequest({ ...STATE, services: [] }, false)).toBeNull();
    expect(toAssistanceRequest({ ...STATE, draft: EMPTY_REQUEST_DRAFT }, false)).toBeNull();
    expect(stepComplete(0, { ...STATE, target: { kind: "choose", destinationId: null } })).toBe(
      false,
    );
  });

  it("names services and the other hotels, and words a help-me-choose message", () => {
    const catalogue = [{ key: "negotiation" as const, name: "Negotiate rates", chargeable: true }];
    expect(serviceNames(["negotiation", "site_visit"], catalogue)).toEqual([
      "Negotiate rates",
      "site_visit",
    ]);
    expect(othersSummary(1)).toBeNull();
    expect(othersSummary(3)).toBe("and 2 other hotels");
    const message = helpMeChooseMessage("Jaipur", STATE, ["Check availability"]);
    expect(message).toContain("Please help me choose a hotel in Jaipur.");
    expect(message).toContain("Help with: Check availability");
    expect(message).not.toContain("Budget");
  });
});
