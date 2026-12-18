import { afterEach, describe, expect, it, vi } from "vitest";

import { ANALYTICS_EVENTS, enquiryEvent, trackEvent } from "./track-event";

afterEach(() => vi.unstubAllGlobals());

describe("the site's events (D-243)", () => {
  it("does nothing while no counter's script is on the page, or on the server", () => {
    expect(() => trackEvent(ANALYTICS_EVENTS.enquirySent)).not.toThrow();
    vi.stubGlobal("window", {});
    expect(() => trackEvent(ANALYTICS_EVENTS.enquirySent)).not.toThrow();
  });

  it("tells Umami or Plausible the event's name and nothing else", () => {
    const track = vi.fn();
    const plausible = vi.fn();
    vi.stubGlobal("window", { umami: { track }, plausible });
    trackEvent(ANALYTICS_EVENTS.demoRequested);
    expect(track).toHaveBeenCalledWith("demo_requested");
    expect(plausible).toHaveBeenCalledWith("demo_requested");
    expect(track.mock.calls[0]).toHaveLength(1);
  });

  it("counts a demo request apart from an enquiry", () => {
    expect(enquiryEvent(true)).toBe("demo_requested");
    expect(enquiryEvent(false)).toBe("enquiry_sent");
  });
});
