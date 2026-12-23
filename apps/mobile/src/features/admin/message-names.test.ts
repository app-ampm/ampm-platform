import { messageArea, messageName, messageWhen } from "./message-names";

describe("messageName", () => {
  it("names a message by what it is, not by its key", () => {
    expect(messageName("subscription.expiring")).toBe("Plan ends soon");
    expect(messageName("hotel_form.link")).toBe("Hotel form link");
  });

  it.each(["invoice_sent", "due_soon", "late", "received", "milestone_paid", "said_paid"])(
    "names payment.%s, about a wedding's payments (D-325)",
    (what) => {
      expect(messageName(`payment.${what}`)).not.toBe(`Payment ${what.replace("_", " ")}`);
      expect(messageWhen(`payment.${what}`)).not.toBeNull();
    },
  );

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
    expect(messageArea("system.disk_low")).toBe("system");
    expect(messageArea("booking.reminder")).toBe("system");
  });
});
