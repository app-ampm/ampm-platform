import { ME_DEMO, ME_LOCKED, ME_SUBSCRIBER } from "./portal.fixtures";
import {
  billingLabel,
  canBrowseHotels,
  firstName,
  greeting,
  hasHotelAssistance,
  isDiscoveryActive,
  paymentPhase,
  planPromise,
  termSpan,
  termWords,
} from "./portal.format";

describe("portal.format", () => {
  it("greets by the first word of the name, and not at all when the name is blank", () => {
    expect(firstName("  Ananya   Sharma ")).toBe("Ananya");
    expect(greeting("Ananya Sharma")).toBe("Hello, Ananya");
    expect(firstName("   ")).toBeNull();
    expect(greeting("")).toBeUndefined();
  });

  it("opens the subscriber home only when the subscription reaches every hotel", () => {
    expect(isDiscoveryActive(ME_SUBSCRIBER)).toBe(true);
    expect(isDiscoveryActive(ME_LOCKED)).toBe(false);
    // A demo principal browses its scoped set but has not activated discovery.
    expect(isDiscoveryActive(ME_DEMO)).toBe(false);
    expect(canBrowseHotels(ME_DEMO)).toBe(true);
    expect(canBrowseHotels(ME_LOCKED)).toBe(false);
    expect(hasHotelAssistance(ME_SUBSCRIBER)).toBe(true);
    expect(hasHotelAssistance(ME_DEMO)).toBe(false);
  });

  it("names the plan's modules, billing and term for the card", () => {
    expect(planPromise("hotel_assistance").text).toBe("We check your dates with the hotel");
    expect(planPromise("menus").text).toBe("Menus");
    expect(billingLabel("one_time")).toBe("One time");
    expect(billingLabel("recurring")).toBe("Recurring");
    expect([termWords(30), termWords(365), termWords(10), termWords(1)]).toEqual([
      "a month",
      "a year",
      "10 days",
      "a day",
    ]);
  });

  it("says when a plan bought today opens and closes, or that it waits for the running one", () => {
    const now = new Date("2026-11-06T09:00:00.000Z");
    expect(termSpan(29, now)).toBe("Open from today, 6 Nov, to 5 Dec.");
    expect(termSpan(29, now, "2026-11-01T09:00:00.000Z")).toBe("Open from today, 6 Nov, to 5 Dec.");
    expect(termSpan(30, now, "2026-12-05T09:00:00.000Z")).toBe(
      "Starts 5 Dec, when this one ends, and runs to 4 Jan.",
    );
  });

  it("follows a purchase from not started to pending to activating", () => {
    expect(paymentPhase(null, false)).toBe("idle");
    expect(paymentPhase(null, true)).toBe("idle");
    expect(paymentPhase("sub-1", false)).toBe("pending");
    expect(paymentPhase("sub-1", true)).toBe("activating");
  });
});
