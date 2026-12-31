import {
  channelsInWords,
  formatMoment,
  notificationChannelLabel,
  notificationStatusLabel,
  notificationStatusTone,
  notificationSummary,
} from "./notifications.format";
import { notificationFixture } from "./admin.test-utils";

describe("notifications.format", () => {
  it("labels every channel", () => {
    expect(notificationChannelLabel("in_app")).toBe("In the app");
    expect(notificationChannelLabel("email")).toBe("Email");
    expect(notificationChannelLabel("whatsapp")).toBe("WhatsApp");
    expect(notificationChannelLabel("sms")).toBe("Text message");
    expect(notificationChannelLabel("push")).toBe("Phone alert");
  });

  it("joins the ways a message goes out, keeping WhatsApp's own capitals", () => {
    expect(channelsInWords(["email"])).toBe("Email");
    expect(channelsInWords(["email", "whatsapp", "push"])).toBe("Email, WhatsApp and phone alert");
  });

  it("says where a message is, in gold when it was not sent and peacock once it arrived", () => {
    expect(notificationStatusLabel("queued")).toBe("Waiting");
    expect(notificationStatusLabel("delivered")).toBe("Arrived");
    expect(notificationStatusLabel("failed")).toBe("Not sent");
    expect(notificationStatusLabel("read")).toBe("Read");
    expect(notificationStatusTone("failed")).toBe("danger");
    expect(notificationStatusTone("delivered")).toBe("success");
    expect(notificationStatusTone("read")).toBe("success");
    expect(notificationStatusTone("sent")).toBe("info");
    expect(notificationStatusTone("queued")).toBe("neutral");
  });

  it("summarises a row for a screen reader", () => {
    expect(notificationSummary(notificationFixture())).toBe(
      "Invite to a client, Email, Arrived, 5 November 2026, 18:00",
    );
  });

  it("formats a moment and leaves a bad date untouched", () => {
    expect(formatMoment(notificationFixture().createdAt)).toBe("5 November 2026, 18:00");
    expect(formatMoment("not-a-date")).toBe("not-a-date");
  });
});
