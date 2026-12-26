import { describe, expect, it } from "vitest";

import {
  isLockedOn,
  isMandatoryEvent,
  NOTIFICATION_TOPICS,
  topicOfEvent,
  topicsFor,
  WHATSAPP_CONSENT_NOTICE,
} from "./topics";

describe("notification topics", () => {
  it("puts every event type in one topic at most", () => {
    const all = NOTIFICATION_TOPICS.flatMap((topic) => topic.eventTypes);
    expect(new Set(all).size).toBe(all.length);
  });

  it("gives a client their account, plan, requests, chat and agreements, and the team its own", () => {
    expect(topicsFor("client").map((topic) => topic.key)).toEqual([
      "account",
      "plan",
      "requests",
      "chat",
      "agreements",
    ]);
    expect(topicsFor("staff").map((topic) => topic.key)).toEqual([
      "account",
      "enquiries",
      "leads",
      "client_plans",
      "milestones",
      "hotel_data",
      "clean_ups",
      "system",
    ]);
  });

  it("lists a switched part's topic only once it is on (D-306)", () => {
    const keys = (features: string[]) => topicsFor("staff", features).map((topic) => topic.key);
    expect(keys([])).not.toContain("weddings");
    expect(keys(["weddings"])).toContain("weddings");
    expect(topicsFor("client").map((topic) => topic.key)).not.toContain("wedding");
    expect(topicsFor("client", ["weddings"]).map((topic) => topic.key)).toContain("wedding");
  });

  it("offers WhatsApp to clients only", () => {
    const withWhatsapp = NOTIFICATION_TOPICS.filter((topic) => topic.channels.includes("whatsapp"));
    expect(withWhatsapp.every((topic) => topic.audiences.join() === "client")).toBe(true);
  });

  it("locks account, plan and system notices on, and leaves the rest to the person", () => {
    expect(isMandatoryEvent("auth.client_otp")).toBe(true);
    expect(isMandatoryEvent("subscription.expired")).toBe(true);
    expect(isMandatoryEvent("system.disk_space")).toBe(true);
    expect(isMandatoryEvent("enquiry.status_changed")).toBe(false);
    expect(isMandatoryEvent("hotel_form.link")).toBe(false);
    expect(topicOfEvent("crm.follow_up_due")?.key).toBe("leads");
  });

  it("leaves a mandatory topic's push to the person, and locks its other channels", () => {
    const plan = topicOfEvent("subscription.expired");
    expect(isLockedOn(plan, "in_app")).toBe(true);
    expect(isLockedOn(plan, "push")).toBe(false);
    expect(isLockedOn(topicOfEvent("enquiry.status_changed"), "in_app")).toBe(false);
    expect(isLockedOn(undefined, "email")).toBe(false);
  });

  it("pushes what waits on a person, and an identity document that was opened, never other alerts or reports", () => {
    const pushed = NOTIFICATION_TOPICS.filter((topic) => topic.channels.includes("push"));
    expect(pushed.map((topic) => topic.key)).toEqual([
      "plan",
      "requests",
      "chat",
      "agreements",
      "wedding",
      "enquiries",
      "weddings",
      "guests",
      "identity_documents",
      "wedding_day",
      "incidents",
      "closing",
      "tasks",
      "leads",
    ]);
  });

  it("versions the WhatsApp notice", () => {
    expect(WHATSAPP_CONSENT_NOTICE.version).toMatch(/^wa-consent-/);
  });
});
