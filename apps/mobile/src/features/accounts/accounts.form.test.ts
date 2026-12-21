import {
  buildPaymentBody,
  emptyPaymentDraft,
  hasPaymentErrors,
  reasonError,
  validatePayment,
} from "./accounts.form";

describe("record-payment form", () => {
  it("defaults to a blank bank-transfer draft", () => {
    expect(emptyPaymentDraft()).toEqual({ reference: "", method: "bank_transfer", paidAt: "" });
  });

  it("requires a reference and rejects a malformed date", () => {
    expect(
      hasPaymentErrors(
        validatePayment({ reference: "UTR123", method: "bank_transfer", paidAt: "" }),
      ),
    ).toBe(false);
    expect(validatePayment({ ...emptyPaymentDraft(), reference: " " }).reference).toBeDefined();
    expect(
      validatePayment({ reference: "x", method: "upi", paidAt: "01-2027" }).paidAt,
    ).toBeDefined();
  });

  it("refuses a day still to come in India, and takes today from the first minute of it", () => {
    const draft = { reference: "UTR 1", method: "bank_transfer", paidAt: "2026-12-22" } as const;
    // 23:59 on the 21st in India, then midnight: still the 21st by UTC.
    const lateOn21st = new Date("2026-12-21T18:29:00.000Z");
    const startOf22nd = new Date("2026-12-21T18:30:00.000Z");
    expect(validatePayment(draft, lateOn21st).paidAt).toBe(
      "This day hasn't come yet. Enter today or an earlier day.",
    );
    expect(validatePayment(draft, startOf22nd).paidAt).toBeUndefined();
    expect(validatePayment({ ...draft, paidAt: "2026-12-01" }, lateOn21st).paidAt).toBeUndefined();
  });

  it("builds the body: trims the reference, omits a blank date, sends a set date as midnight UTC", () => {
    expect(buildPaymentBody({ reference: " UTR 9 ", method: "upi", paidAt: "" })).toEqual({
      reference: "UTR 9",
      method: "upi",
    });
    expect(buildPaymentBody({ reference: "x", method: "cheque", paidAt: "2027-01-05" })).toEqual({
      reference: "x",
      method: "cheque",
      paidAt: "2027-01-05T00:00:00.000Z",
    });
  });
});

describe("reasonError", () => {
  it("asks for 3 to 255 characters, as the API does", () => {
    expect(reasonError(" ok ")).toBeDefined();
    expect(reasonError("Cheque bounced")).toBeUndefined();
    expect(reasonError("x".repeat(256))).toBeDefined();
  });
});
