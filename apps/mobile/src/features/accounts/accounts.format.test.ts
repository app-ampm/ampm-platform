import {
  accountCreatedLabel,
  accountDay,
  accountFactsLine,
  accountRowSummary,
  accountStatusLabel,
  accountStatusTone,
  activationSourceLabel,
  paymentMethodLabel,
  subscriptionStatusLabel,
  subscriptionStatusTone,
} from "./accounts.format";

describe("accounts.format", () => {
  it("labels and tones account and subscription status", () => {
    expect(accountStatusLabel("prospect")).toBe("Prospect");
    expect(accountStatusTone("active")).toBe("success");
    expect(accountStatusTone("suspended")).toBe("warning");
    expect(subscriptionStatusLabel("pending_payment")).toBe("Not paid yet");
    expect(subscriptionStatusTone("active")).toBe("success");
    expect(subscriptionStatusTone("pending_payment")).toBe("warning");
  });

  it("labels the manual payment methods", () => {
    expect(paymentMethodLabel("bank_transfer")).toBe("Bank transfer");
    expect(paymentMethodLabel("upi")).toBe("UPI");
    expect(paymentMethodLabel("cheque")).toBe("Cheque");
  });

  it("says how a plan was paid", () => {
    expect(activationSourceLabel("gateway_webhook")).toBe("Paid online");
    expect(activationSourceLabel("manual")).toBe("Recorded by the team");
    expect(activationSourceLabel(null)).toBe("Not activated yet");
  });

  it("formats the created label and the screen-reader row summary", () => {
    expect(accountCreatedLabel("2026-11-01T09:00:00Z")).toMatch(/^Added \d+ November 2026$/);
    expect(accountDay("2026-11-01T09:00:00Z")).toMatch(/^\d+ November 2026$/);
    expect(accountRowSummary("Taj", "active")).toBe("Taj, active");
  });

  it("says who they are and since when, skipping a couple not yet named", () => {
    const createdAt = "2026-11-01T09:00:00Z";
    const name = "Sharma family";
    expect(
      accountFactsLine({ isDemo: false, name, coupleNames: "Priya & Arjun", createdAt }),
    ).toMatch(/^Priya & Arjun, client since \d+ November 2026$/);
    expect(accountFactsLine({ isDemo: true, name, coupleNames: null, createdAt })).toMatch(
      /^Demo since \d+ November 2026$/,
    );
  });

  it("does not repeat the couple when the client is already named after them", () => {
    const account = { isDemo: false, name: "Priya & Arjun", coupleNames: "Priya & Arjun" };
    expect(accountFactsLine({ ...account, createdAt: "2026-11-01T09:00:00Z" })).toMatch(
      /^Client since \d+ November 2026$/,
    );
  });
});
