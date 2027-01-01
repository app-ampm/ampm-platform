import { describe, expect, it } from "vitest";

import { CHAT_ANCHOR_ID } from "./contact-ids";
import {
  dayFromQuery,
  destinationFromQuery,
  guestsFromQuery,
  isDemoRequest,
  reachOf,
} from "./contact-request";

describe("destinationFromQuery (D-241)", () => {
  it("writes the place a destination page sent into the form, trimmed and within the enquiry's limit", () => {
    expect(destinationFromQuery("Udaipur")).toBe("Udaipur");
    expect(destinationFromQuery(["  Goa ", "Kerala"])).toBe("Goa");
    expect(destinationFromQuery(undefined)).toBe("");
    expect(destinationFromQuery("x".repeat(400))).toHaveLength(255);
  });
});

describe("the homepage's short form, written into the enquiry", () => {
  it("takes a guest count that is a number and leaves anything else out", () => {
    expect(guestsFromQuery("300")).toBe("300");
    expect(guestsFromQuery("about 300")).toBe("");
    expect(guestsFromQuery(undefined)).toBe("");
  });

  it("takes a day a date field would write, and no other", () => {
    expect(dayFromQuery("2027-02-12")).toBe("2027-02-12");
    expect(dayFromQuery("12/02/2027")).toBe("");
    expect(dayFromQuery(["2027-02-12", "x"])).toBe("2027-02-12");
  });
});

describe("isDemoRequest", () => {
  it("opens the demo request for ?type=demo only", () => {
    expect(isDemoRequest("demo")).toBe(true);
    expect(isDemoRequest(["enquiry", "demo"])).toBe(true);
    expect(isDemoRequest(undefined)).toBe(false);
    expect(isDemoRequest("enquiry")).toBe(false);
    expect(isDemoRequest("DEMO")).toBe(false);
  });
});

describe("reachOf", () => {
  const phone = "+919876543210";
  const email = "rhea@example.com";

  it("calls the mobile when no way was chosen (W7)", () => {
    expect(reachOf({ phone, email })).toEqual({ channel: "call", address: "+91 98765 43210" });
    expect(reachOf({ phone, email, contactPreference: "phone" })).toEqual({
      channel: "call",
      address: "+91 98765 43210",
    });
  });

  it("follows the chosen way when its address was given", () => {
    expect(reachOf({ phone, email, contactPreference: "whatsapp" })).toEqual({
      channel: "whatsapp",
      address: "+91 98765 43210",
    });
    expect(reachOf({ phone, email, contactPreference: "email" })).toEqual({
      channel: "email",
      address: email,
    });
  });

  it("writes to the email when no mobile was given, whatever way was chosen", () => {
    for (const contactPreference of [undefined, "phone", "whatsapp", "email"] as const) {
      expect(reachOf({ email, contactPreference })).toEqual({ channel: "email", address: email });
    }
  });
});

describe("chat anchor", () => {
  it("is the fragment the chat pill links to", () => {
    expect(CHAT_ANCHOR_ID).toBe("chat");
  });
});
