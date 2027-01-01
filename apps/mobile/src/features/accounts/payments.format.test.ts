import {
  paymentAmountLabel,
  paymentDirectionLabel,
  paymentMethodLabel,
  paymentPaidLabel,
  paymentPurposeLabel,
  paymentReferenceLabel,
  paymentStatusLabel,
  paymentStatusTone,
} from "./payments.format";

describe("payments.format", () => {
  it("labels and tones the direction", () => {
    expect(paymentDirectionLabel("inbound")).toBe("Paid in");
    expect(paymentDirectionLabel("outbound")).toBe("Paid out");
  });

  it("labels the purpose and the method, including the online gateway", () => {
    expect(paymentPurposeLabel("subscription")).toBe("Subscription");
    expect(paymentPurposeLabel("vendor_payment")).toBe("Vendor payment");
    expect(paymentMethodLabel("gateway")).toBe("Gateway");
    expect(paymentMethodLabel("bank_transfer")).toBe("Bank transfer");
    expect(paymentMethodLabel("upi")).toBe("UPI");
  });

  it("names a payment by what the bank or the gateway calls it, never by AMPM's own key", () => {
    const unnamed = { status: "succeeded", providerRef: null, reference: null } as const;
    expect(
      paymentReferenceLabel({
        method: "bank_transfer",
        status: "succeeded",
        providerRef: "manual_018f",
        reference: "UTR 4021",
      }),
    ).toBe("Ref UTR 4021");
    expect(paymentReferenceLabel({ ...unnamed, method: "gateway", providerRef: "order_9A" })).toBe(
      "Ref order_9A",
    );
    expect(paymentReferenceLabel({ ...unnamed, method: "cash", providerRef: "manual_018f" })).toBe(
      "No reference on record",
    );
    expect(paymentReferenceLabel({ ...unnamed, method: "gateway" })).toBeNull();
    // A transfer the client has only said they will make: nothing is missing yet (D-305).
    expect(
      paymentReferenceLabel({ ...unnamed, method: "bank_transfer", status: "pending" }),
    ).toBeNull();
  });

  it("labels and tones the status", () => {
    expect(paymentStatusLabel("succeeded")).toBe("Succeeded");
    expect(paymentStatusLabel("pending")).toBe("Pending");
    expect(paymentStatusTone("succeeded")).toBe("success");
    expect(paymentStatusTone("failed")).toBe("danger");
  });

  it("formats the amount as an internal rupee figure (25,000.00 → paise)", () => {
    expect(paymentAmountLabel({ minor: 2_500_000, currency: "INR" })).toContain("25,000");
  });

  it("formats the settled date, or marks a pending payment (direction-neutral)", () => {
    expect(paymentPaidLabel("2026-11-08T10:00:00Z")).toMatch(/November 2026/);
    expect(paymentPaidLabel(null)).toBe("Pending");
  });
});
