import { describe, expect, it } from "vitest";

import { providerRefsFor } from "./email-delivery.repository.js";
import { normaliseAddress, outcomeOf, resendEvent, storedPayload } from "./resend-events.js";

const event = (type: string, extra: Record<string, unknown> = {}) =>
  resendEvent.parse({
    type,
    created_at: "2026-12-17T10:00:00.000Z",
    data: {
      email_id: "em_1",
      message_id: "<m1@ampmverse.com>",
      to: ["a@example.com"],
      subject: "Hi",
      ...extra,
    },
  });

describe("Resend delivery events (D-213)", () => {
  it("reads delivered, complained and failed, and ignores what AMPM does not act on", () => {
    expect(outcomeOf(event("email.delivered"))).toEqual({ kind: "delivered" });
    expect(outcomeOf(event("email.complained"))).toEqual({ kind: "complained" });
    expect(outcomeOf(event("email.failed"))).toEqual({ kind: "failed" });
    for (const type of [
      "email.sent",
      "email.opened",
      "email.delivery_delayed",
      "contact.created",
    ]) {
      expect(outcomeOf(event(type))).toEqual({ kind: "ignored" });
    }
  });

  it("treats only a Permanent bounce as permanent", () => {
    const bounce = (type: string) =>
      event("email.bounced", { bounce: { type, subType: "General" } });
    expect(outcomeOf(bounce("Permanent"))).toEqual({ kind: "bounced", permanent: true });
    expect(outcomeOf(bounce("Transient"))).toEqual({ kind: "bounced", permanent: false });
    expect(outcomeOf(bounce("Undetermined"))).toEqual({ kind: "bounced", permanent: false });
    expect(outcomeOf(event("email.bounced"))).toEqual({ kind: "bounced", permanent: false });
  });

  it("stores neither the subject nor anything else beyond what the job needs", () => {
    const stored = JSON.stringify(storedPayload(event("email.bounced")));
    expect(stored).not.toContain("subject");
    expect(stored).toContain("m1@ampmverse.com");
  });

  it("stores a copy the job reads back, even with fields absent", () => {
    const bare = resendEvent.parse({ type: "email.delivered", data: { to: ["a@example.com"] } });
    expect(resendEvent.parse(storedPayload(bare))).toEqual(bare);
    const full = event("email.bounced", { bounce: { type: "Permanent" } });
    expect(resendEvent.parse(storedPayload(full)).data.bounce).toEqual({ type: "Permanent" });
  });

  it("normalises an address and matches a Message-ID with or without its angle brackets", () => {
    expect(normaliseAddress("  Pat@Example.COM ")).toBe("pat@example.com");
    expect(providerRefsFor("<m1@ampmverse.com>")).toEqual([
      "m1@ampmverse.com",
      "<m1@ampmverse.com>",
    ]);
    expect(providerRefsFor("m1@ampmverse.com")).toEqual(["m1@ampmverse.com", "<m1@ampmverse.com>"]);
  });
});
