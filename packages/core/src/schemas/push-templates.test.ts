import { describe, expect, it } from "vitest";

import { NOTIFICATION_TOPICS, topicOfEvent } from "../notification/topics";
import { DEFAULT_NOTIFICATION_TEMPLATES } from "./notification-templates";

const PUSHED = Object.entries(DEFAULT_NOTIFICATION_TEMPLATES).filter(([, value]) => value.push);

/** In the catalogue for the day something sends it; nothing queues it today. */
const NEVER_SENT = ["enquiry.updated"];

describe("push wording", () => {
  it("gives every event of a topic offered by push its wording, and no other event", () => {
    const offered = NOTIFICATION_TOPICS.filter((topic) => topic.channels.includes("push"))
      .flatMap((topic) => topic.eventTypes)
      .filter((eventType) => !NEVER_SENT.includes(eventType));
    expect(PUSHED.map(([key]) => key).sort()).toEqual([...offered].sort());
  });

  it("never carries a value, since it shows on a locked phone", () => {
    for (const [key, template] of PUSHED) {
      expect(`${template.push?.title} ${template.push?.body}`, key).not.toMatch(/\{\{/);
    }
  });

  it("fits on a lock screen", () => {
    for (const [key, template] of PUSHED) {
      expect(template.push?.title.length, key).toBeLessThanOrEqual(45);
      expect(template.push?.body.length, key).toBeLessThanOrEqual(60);
    }
  });

  it("never pushes an account or security message", () => {
    expect(PUSHED.some(([key]) => topicOfEvent(key)?.key === "account")).toBe(false);
  });
});
