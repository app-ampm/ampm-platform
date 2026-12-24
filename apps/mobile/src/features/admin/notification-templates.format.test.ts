import type { NotificationTemplate } from "@ampm/core";

import {
  definedChannels,
  placeholderWords,
  templateChannelLabel,
  templateChannelsSummary,
  templateEntries,
  templateLine,
  templatePlaceholders,
  templateSummary,
  withWords,
} from "./notification-templates.format";

const emailOnly: NotificationTemplate = {
  email: { subject: "Hi {{name}}", html: "<p>{{name}} — {{code}}</p>", text: "{{name}} {{code}}" },
};
const multi: NotificationTemplate = {
  sms: { text: "On {{date}}" },
  push: { title: "Reminder", body: "At {{time}}" },
  whatsapp: { providerTemplateId: "wa_reminder", params: ["{{name}}"] },
};

describe("notification-templates.format", () => {
  it("names each way out", () => {
    expect(templateChannelLabel("email")).toBe("Email");
    expect(templateChannelLabel("sms")).toBe("Text message");
    expect(templateChannelLabel("whatsapp")).toBe("WhatsApp");
    expect(templateChannelLabel("push")).toBe("Phone alert");
  });

  it("lists the channels a template defines, in display order", () => {
    expect(definedChannels(emailOnly)).toEqual(["email"]);
    expect(definedChannels(multi)).toEqual(["sms", "whatsapp", "push"]);
  });

  it("summarises the defined channels, and says when there are none", () => {
    expect(templateChannelsSummary(emailOnly)).toBe("Email");
    expect(templateChannelsSummary(multi)).toBe("Text message, WhatsApp and phone alert");
    expect(templateChannelsSummary({})).toBe("Not sent any way");
  });

  it("collects the distinct {{variables}} across channels in first-seen order", () => {
    expect(templatePlaceholders(emailOnly)).toEqual(["name", "code"]);
    expect(templatePlaceholders(multi)).toEqual(["date", "name", "time"]);
    expect(templatePlaceholders({})).toEqual([]);
  });

  it("summarises a row for the screen reader", () => {
    expect(templateSummary("staff.invite", emailOnly)).toBe(
      "Invite to the team, Email. When you invite a colleague",
    );
  });

  it("puts how and when under a message's name, and only how for one it doesn't know", () => {
    expect(templateLine({ key: "staff.invite", template: emailOnly })).toBe(
      "Email. When you invite a colleague",
    );
    expect(templateLine({ key: "booking.reminder", template: emailOnly })).toBe("Email");
  });

  it("writes the parts AMPM fills in as words", () => {
    expect(placeholderWords("activationUrl")).toBe("activation link");
    expect(placeholderWords("hotel_name")).toBe("hotel name");
    expect(withWords("Hi {{name}}, open {{ activationUrl }}.")).toBe(
      "Hi [name], open [activation link].",
    );
  });

  it("lists the messages of one group by name", () => {
    const templates = {
      "subscription.expired": multi,
      "staff.invite": emailOnly,
      "auth.new_device": multi,
    };
    expect(templateEntries(templates, "all").map((entry) => entry.key)).toEqual([
      "staff.invite",
      "auth.new_device",
      "subscription.expired",
    ]);
    expect(templateEntries(templates, "plans").map((entry) => entry.key)).toEqual([
      "subscription.expired",
    ]);
  });

  it("lists a switched part's messages only while it is on (D-306)", () => {
    const templates = {
      "wedding.lead_given": multi,
      "approval.sent": multi,
      "request.sent": multi,
      "task.given": multi,
      "staff.invite": emailOnly,
    };
    const keys = (features?: string[]) =>
      templateEntries(templates, "all", features).map((entry) => entry.key);
    expect(keys()).toEqual(["staff.invite"]);
    expect(keys(["weddings"]).sort()).toEqual([
      "approval.sent",
      "request.sent",
      "staff.invite",
      "task.given",
      "wedding.lead_given",
    ]);
  });
});
