import { GUEST_MESSAGE_TEMPLATES } from "@ampm/core";

import { messageArea, messageName, messageWhen } from "./message-names";

describe("messageName", () => {
  it("names a message by what it is, not by its key", () => {
    expect(messageName("subscription.expiring")).toBe("Plan ends soon");
    expect(messageName("hotel_form.link")).toBe("Hotel form link");
  });

  it.each([
    "invoice_sent",
    "invoice_paid",
    "due_soon",
    "late",
    "received",
    "milestone_paid",
    "said_paid",
  ])("names payment.%s, about a wedding's payments (D-325)", (what) => {
    expect(messageName(`payment.${what}`)).not.toBe(`Payment ${what.replace("_", " ")}`);
    expect(messageWhen(`payment.${what}`)).not.toBeNull();
  });

  it("names every message to a guest, in both languages (D-372)", () => {
    const keys = Object.keys(GUEST_MESSAGE_TEMPLATES);
    expect(new Set(keys.map(messageName)).size).toBe(8);
    expect(keys.filter((key) => messageWhen(key) === null)).toEqual([]);
    expect(messageName("guest_message.invitation.hi")).toBe("Wedding invitation, in Hindi");
  });

  it("marks the copy that goes to a team", () => {
    expect(messageName("subscription.expiring.sales")).toBe("Plan ends soon, for sales");
    expect(messageWhen("subscription.expiring.sales")).toBe("Some days before a plan ends");
  });

  it("reads a key it does not know in the key's own words", () => {
    expect(messageName("booking.reminder")).toBe("Booking reminder");
    expect(messageName("lead.follow_up-due")).toBe("Lead follow up due");
    expect(messageName("")).toBe("");
    expect(messageWhen("booking.reminder")).toBeNull();
  });
});

describe("messageArea", () => {
  it("gathers messages by who they are for, and leaves the rest with the team's own", () => {
    expect(messageArea("auth.password_reset")).toBe("accounts");
    expect(messageArea("subscription.expired")).toBe("plans");
    expect(messageArea("payment.late")).toBe("plans");
    expect(messageArea("proposal.shared")).toBe("enquiries");
    expect(messageArea("guest_message.reminder.hi")).toBe("guests");
    expect(messageArea("system.disk_low")).toBe("system");
    expect(messageArea("booking.reminder")).toBe("system");
  });
});
