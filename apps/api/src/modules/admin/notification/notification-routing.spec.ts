import { describe, expect, it } from "vitest";

import { FakeNotificationRepository } from "../../../../test/notification-fakes.js";
import { recipientChannel, type RoutedNotice } from "./notification-routing.js";

const USER = "user-1";

function notice(overrides: Partial<RoutedNotice> = {}): RoutedNotice {
  return {
    recipientType: "user",
    recipientId: USER,
    channel: "in_app",
    eventType: "enquiry.status_changed",
    ...overrides,
  };
}

describe("recipientChannel (D-211)", () => {
  it("follows the recipient's preference for an ordinary notice", async () => {
    const repo = new FakeNotificationRepository();
    expect(await recipientChannel(notice(), repo)).toBe("in_app");
    repo.disabled.add(`${USER}|enquiry.status_changed|in_app`);
    expect(await recipientChannel(notice(), repo)).toBeNull();
  });

  it("sends a mandatory topic's notice whatever a stored preference says", async () => {
    const repo = new FakeNotificationRepository();
    repo.disabled.add(`${USER}|subscription.expired|in_app`);
    const expired = notice({ eventType: "subscription.expired" });
    expect(await recipientChannel(expired, repo)).toBe("in_app");
  });

  it("sends WhatsApp only to an opted-in user, and email otherwise (AC-29.7)", async () => {
    const repo = new FakeNotificationRepository();
    const whatsapp = notice({ channel: "whatsapp" });
    expect(await recipientChannel(whatsapp, repo)).toBe("email");
    repo.disabled.add(`${USER}|enquiry.status_changed|email`);
    expect(await recipientChannel(whatsapp, repo)).toBeNull();
    repo.whatsappOptedIn.add(USER);
    expect(await recipientChannel(whatsapp, repo)).toBe("whatsapp");
  });

  it("applies no preference to an external recipient", async () => {
    const repo = new FakeNotificationRepository();
    repo.disabled.add(`hir-1|hotel_form.link|email`);
    const external = notice({
      recipientType: "external",
      recipientId: "hir-1",
      channel: "email",
      eventType: "hotel_form.link",
    });
    expect(await recipientChannel(external, repo)).toBe("email");
  });
});
