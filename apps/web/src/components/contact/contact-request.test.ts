import { describe, expect, it } from "vitest";

import { CHAT_ANCHOR_ID } from "./contact-ids";
import { destinationFromQuery, isDemoRequest, reachOf } from "./contact-request";

describe("destinationFromQuery (D-241)", () => {
  it("writes the place a destination page sent into the form, trimmed and within the enquiry's limit", () => {
    expect(destinationFromQuery("Udaipur")).toBe("Udaipur");
    expect(destinationFromQuery(["  Goa ", "Kerala"])).toBe("Goa");
    expect(destinationFromQuery(undefined)).toBe("");
    expect(destinationFromQuery("x".repeat(400))).toHaveLength(255);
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
