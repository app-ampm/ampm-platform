import { describe, expect, it } from "vitest";

import { NOTIFICATION_TOPICS } from "../notification/topics";
import { CLIENT_NOTICE_TEMPLATES, clientNoticePath } from "./client-notice-emails";
import { DEFAULT_NOTIFICATION_TEMPLATES } from "./notification-templates";

/** In the catalogue for the day something sends it; nothing queues it today. */
const NEVER_SENT = ["enquiry.updated"];

describe("client notice emails (D-250)", () => {
  it("cover every notice of a client topic that offers in-app and email", () => {
    const offered = NOTIFICATION_TOPICS.filter(
      (topic) =>
        topic.audiences.includes("client") &&
        topic.channels.includes("in_app") &&
        topic.channels.includes("email"),
    )
      .flatMap((topic) => topic.eventTypes)
      .filter((eventType) => !NEVER_SENT.includes(eventType));
    expect(Object.keys(CLIENT_NOTICE_TEMPLATES).sort()).toEqual([...offered].sort());
  });

  it("carry only the person's name and the link", () => {
    for (const [key, { email }] of Object.entries(CLIENT_NOTICE_TEMPLATES)) {
      const placeholders = `${email?.subject}${email?.text}${email?.html}`.match(/\{\{\w+\}\}/g);
      expect([...new Set(placeholders)].sort(), key).toEqual(["{{link}}", "{{name}}"]);
    }
  });

  it("keep each notice's push wording beside the email", () => {
    expect(DEFAULT_NOTIFICATION_TEMPLATES["proposal.shared"]).toMatchObject({
      email: { subject: "Your hotel proposal is ready" },
      push: { title: "Your hotel proposal is ready" },
    });
  });

  it("link to the notice's subject, and nowhere for a notice without an email", () => {
    expect(clientNoticePath("proposal.shared", "p-1")).toBe("/portal/proposals/p-1");
    expect(clientNoticePath("subscription.activated", "u-1")).toBe("/portal/plan");
    expect(clientNoticePath("wedding.on_hold", "w-1")).toBe("/portal/wedding?wedding=w-1");
    expect(clientNoticePath("vendor.sent", "w-1")).toBe("/portal/wedding/vendors?wedding=w-1");
    expect(clientNoticePath("vendor.message", "v-1")).toBe("/portal/wedding/vendors/v-1");
    expect(clientNoticePath("design.message", "d-1")).toBe("/portal/wedding/designs/d-1");
    expect(clientNoticePath("proposal.shared", null)).toBeNull();
    expect(clientNoticePath("enquiry.submitted", "e-1")).toBeNull();
  });

  it.each(["requested", "reminder", "recorded", "settled"])(
    "open what a family is asked about, an approval.%s, where it is read (D-322)",
    (what) => {
      const path = (type: string) => clientNoticePath(`approval.${what}`, "r-1", type);
      expect(path("hotel_proposal")).toBe("/portal/proposals/r-1");
      expect(path("budget_line")).toBe("/portal/approvals");
      expect(path("wedding_project")).toBe("/portal/approvals");
    },
  );
});
