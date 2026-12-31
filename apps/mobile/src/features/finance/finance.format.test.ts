import { paymentFinanceViewFixture } from "../accounts/accounts.test-utils";
import { parseFinanceTab } from "./finance-tab";
import {
  bankReference,
  financeDay,
  financeTabStatus,
  lastAttemptLabel,
  paidWithLabel,
  paymentStateLabel,
  paymentSummary,
  recordingSubject,
  reportRowSummary,
} from "./finance.format";
import { activeRow, reportRowFixture } from "./finance.test-utils";

describe("finance.format", () => {
  it("maps each view to the report's status filter, All plans to none", () => {
    expect(financeTabStatus("awaiting")).toBe("pending_payment");
    expect(financeTabStatus("active")).toBe("active");
    expect(financeTabStatus("expiring")).toBe("expiring");
    expect(financeTabStatus("all")).toBeUndefined();
  });

  it("opens on the view the address names, Not paid yet otherwise (D-233)", () => {
    expect(parseFinanceTab("expiring")).toBe("expiring");
    expect(parseFinanceTab(["active"])).toBe("active");
    expect(parseFinanceTab("lapsed")).toBe("awaiting");
    expect(parseFinanceTab(undefined)).toBe("awaiting");
  });

  it("names the last payment, or says there was none", () => {
    expect(lastAttemptLabel(reportRowFixture({}))).toBe("Not finished, online");
    expect(lastAttemptLabel(reportRowFixture({ lastPayment: null }))).toBe("None yet");
    const awaited = { method: "bank_transfer", status: "pending", paidAt: null } as const;
    const lastPayment = { ...awaited, createdAt: "2026-11-15T04:07:35.000Z" };
    expect(lastAttemptLabel(reportRowFixture({ lastPayment }))).toBe("Waiting, bank transfer");
  });

  it("says how it was paid and where it stands, in plain words", () => {
    expect(paidWithLabel("gateway")).toBe("online");
    expect(paidWithLabel("bank_transfer")).toBe("bank transfer");
    expect(paidWithLabel("upi")).toBe("UPI");
    expect(paymentStateLabel("succeeded")).toBe("Paid");
    expect(paymentStateLabel("initiated")).toBe("Not finished");
    expect(paymentStateLabel("refunded")).toBe("Paid back");
  });

  it("dates a cell shortly, with the year when it is an earlier one", () => {
    const now = new Date("2026-12-21T06:00:00.000Z");
    expect(financeDay("2026-11-15T06:00:00.000Z", now)).toBe("15 Nov");
    expect(financeDay("2027-01-15T06:00:00.000Z", now)).toBe("15 Jan");
    expect(financeDay("2025-11-15T06:00:00.000Z", now)).toBe("15 Nov 2025");
  });

  it("gives the bank's reference of a transfer, and none for a payment online (D-262)", () => {
    const transfer = paymentFinanceViewFixture({ accountName: "Meera & Dev" });
    expect(bankReference(transfer)).toBe("Ref UTR-9001");
    expect(paymentSummary(transfer)).toMatch(/^Meera & Dev, .+, paid, .+, Ref UTR-9001$/);
    const online = paymentFinanceViewFixture({ method: "gateway" });
    expect(bankReference(online)).toBeNull();
    expect(paymentSummary(online)).not.toMatch(/Ref/);
  });

  it("says whose payment the sheet records, and reads a row as one phrase", () => {
    expect(recordingSubject(reportRowFixture({}))).toBe(
      "Prasad & Partner, Hotel Discovery, ₹50,000",
    );
    expect(reportRowSummary(reportRowFixture({}))).toBe(
      "Prasad & Partner, Hotel Discovery, not paid since 15 November 2026",
    );
    expect(reportRowSummary(activeRow())).toBe("Meera & Dev, Hotel Discovery, open");
  });
});
