import type { PaymentMilestone } from "@ampm/core";

import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { TODAY } from "../weddings/weddings.test-utils";
import { askWords } from "./milestone-steps";
import {
  currentMilestone,
  invoiceChip,
  invoiceStep,
  milestoneChip,
  milestoneStanding,
  nextToInvoice,
  paymentDetail,
  totalsWords,
  wasToldToday,
} from "./payments.format";
import {
  ASKED,
  DRAFT_INVOICE,
  FIRST_PAYMENT,
  HELD,
  INVOICE,
  MILESTONES,
  PAPER,
  paymentsOf,
  PLANNED,
  REST,
} from "./wedding-payments.test-utils";

const NOW = new Date(TODAY);
const DAY_AFTER = new Date("2026-12-02T06:30:00.000Z");
const PAID: PaymentMilestone = { ...HELD, invoice: { ...INVOICE, status: "paid" } };
/** One of the family said it is paid, and Finance has not found it yet (D-326). */
const SAID = { ...ASKED, saidPaid: { at: "2026-11-30T06:30:00.000Z", by: "Meera Shah" } };

describe("where a milestone stands", () => {
  it.each([
    ["paid", HELD, NOW, "Paid 1 Nov", "success"],
    ["with the family", ASKED, NOW, "Due 1 Dec", "warning"],
    ["late", ASKED, DAY_AFTER, "One day late", "danger"],
    ["said to be paid, late or not", SAID, DAY_AFTER, "They say it’s paid", "info"],
    ["not asked for yet", PLANNED, NOW, "Due 10 Jan", "info"],
    ["on no day", REST, NOW, "No day yet", "neutral"],
    ["let go", { ...ASKED, status: "waived" as const }, DAY_AFTER, "Let go", "neutral"],
  ])("reads on its chip when %s", (_when, milestone, now, label, tone) => {
    expect(milestoneChip(milestone, now)).toEqual({ label, tone });
  });

  it("is not late on the day itself, whatever the hour in India", () => {
    const lastHour = new Date("2026-12-01T18:00:00.000Z");
    expect(milestoneChip(ASKED, lastHour).label).toBe("Due 1 Dec");
    expect(milestoneChip(ASKED, new Date("2026-12-01T18:31:00.000Z")).label).toBe("One day late");
  });

  it.each([
    [ASKED, NOW, "₹10,00,000 is owed by 1 December 2026."],
    [
      { ...ASKED, received: rupees(400_000) },
      NOW,
      "₹4,00,000 of it has come. ₹6,00,000 is owed by 1 December 2026.",
    ],
    [ASKED, DAY_AFTER, "One day late. ₹10,00,000 is still owed."],
    [PAID, NOW, "All of it has come."],
    [{ ...PAID, received: rupees(550_000) }, NOW, "All of it has come, and ₹50,000 more."],
    [HELD, NOW, "All of it has come. It has no invoice yet."],
    [
      { ...HELD, invoice: DRAFT_INVOICE },
      NOW,
      "All of it has come. Its invoice is written, and waits for its file.",
    ],
    [
      { ...HELD, invoice: { ...DRAFT_INVOICE, file: PAPER } },
      NOW,
      "All of it has come. Its invoice is ready to send.",
    ],
    [REST, NOW, "How much it is gets settled at the end."],
    [PLANNED, NOW, "No invoice yet, so the family hasn’t been asked for it."],
    [
      { ...PLANNED, invoice: DRAFT_INVOICE },
      NOW,
      "Its invoice is written, and waits for its file.",
    ],
    [
      { ...PLANNED, invoice: { ...DRAFT_INVOICE, file: INVOICE.file } },
      NOW,
      "Its invoice is ready to send.",
    ],
    [
      { ...PLANNED, status: "waived" as const, waiveReason: "A gift to them" },
      NOW,
      "AMPM let it go: “A gift to them”",
    ],
  ])("is said in a sentence", (milestone, now, words) => {
    expect(milestoneStanding(milestone, now)).toBe(words);
  });

  it.each([
    ["sent today", { ...ASKED, invoice: { ...INVOICE, sentAt: TODAY } }, true],
    ["reminded today", { ...ASKED, remindedAt: TODAY }, true],
    ["told days ago", ASKED, false],
    ["never asked", REST, false],
  ])("knows whether the family heard of it today: %s", (_what, milestone, told) => {
    expect(wasToldToday(milestone, NOW)).toBe(told);
  });

  it("says who told AMPM that it is paid, and what to do about it", () => {
    expect(milestoneStanding(SAID, DAY_AFTER)).toBe(
      "Meera Shah said on 30 November 2026 that it’s paid. Look for it in the bank, then write it down. One day late. ₹10,00,000 is still owed.",
    );
    const nobody = { ...SAID, saidPaid: { ...SAID.saidPaid, by: null } };
    expect(milestoneStanding(nobody, NOW)).toMatch(/^The family said on 30 November 2026/);
  });

  it.each([
    ["nothing of it has come", 0, "It asks for ₹3,00,000. What’s printed"],
    ["some has", 100_000, "It asks for ₹3,00,000, and ₹1,00,000 of that has come. What’s printed"],
    ["all has", 300_000, "All of it has come, so they’re asked for nothing. What’s printed"],
  ])("says what sending an invoice asks of them when %s", (_when, came, words) => {
    const ready = { ...PLANNED, received: rupees(came), invoice: DRAFT_INVOICE };
    expect(askWords("send", ready, NOW).description).toContain(words);
  });

  it("has Finance look in the bank before reminding them", () => {
    expect(askWords("remind", SAID, NOW).description).toMatch(/^They say it’s paid, so look/);
    expect(askWords("remind", ASKED, NOW).description).toMatch(/^They read that/);
  });
});

describe("where an invoice stands", () => {
  it.each([
    ["draft", "Not sent yet"],
    ["cancelled", "Cancelled"],
    ["paid", "Paid 1 Nov"],
    ["partially_paid", "Part paid"],
    ["issued", "Due 1 Dec"],
  ] as const)("reads on its chip when %s", (status, label) => {
    expect(invoiceChip({ ...INVOICE, status }, [FIRST_PAYMENT], NOW).label).toBe(label);
  });

  it("says it is late before it says that some of it came", () => {
    const partPaid = { ...INVOICE, status: "partially_paid" as const };
    expect(invoiceChip(partPaid, [], DAY_AFTER)).toEqual({ label: "One day late", tone: "danger" });
  });
});

describe("a wedding's payments together", () => {
  it("says what was invoiced and what came, and leaves out what nobody was asked for", () => {
    expect(totalsWords(paymentsOf(MILESTONES).totals)).toBe("₹10,00,000 invoiced, ₹5,00,000 paid");
    expect(totalsWords(paymentsOf([HELD]).totals)).toBe("₹5,00,000 paid");
    expect(totalsWords(paymentsOf([PLANNED]).totals)).toBe("Nothing paid yet");
  });

  it.each<[string, PaymentMilestone, string]>([
    ["nobody was asked for", PLANNED, "Not asked yet"],
    ["written down without a file", { ...PLANNED, invoice: DRAFT_INVOICE }, "Waits for its file"],
    ["with its file", { ...PLANNED, invoice: { ...DRAFT_INVOICE, file: PAPER } }, "Ready to send"],
    ["the family has", ASKED, "With the family"],
    ["part paid", { ...ASKED, invoice: { ...INVOICE, status: "partially_paid" } }, "Part paid"],
    ["paid", HELD, "Paid 1 Nov"],
  ])("says of a part that is %s what is left to do", (_which, milestone, label) => {
    expect(invoiceStep(milestone, NOW).label).toBe(label);
  });

  it("says that the family's payment is late before anything else", () => {
    expect(invoiceStep(ASKED, DAY_AFTER)).toEqual({ label: "One day late", tone: "danger" });
  });

  it("knows which one is being paid, and which one needs its invoice next", () => {
    const all = { milestones: [PAID, ASKED, REST] };
    expect(currentMilestone(all)?.id).toBe(ASKED.id);
    expect(nextToInvoice(all)?.id).toBe(REST.id);
    // One that was paid before its invoice needs that still, and is not being paid.
    expect(nextToInvoice({ milestones: [...MILESTONES] })?.id).toBe(HELD.id);
    const ready = { ...HELD, invoice: { ...DRAFT_INVOICE, file: PAPER } };
    expect(nextToInvoice({ milestones: [ready, REST] })?.id).toBe(HELD.id);
    const letGo = { ...HELD, status: "waived" as const };
    expect(nextToInvoice({ milestones: [letGo, PAID, ASKED] })).toBeNull();
    expect(currentMilestone({ milestones: [HELD, PLANNED] })?.id).toBe(PLANNED.id);
    expect(currentMilestone({ milestones: [HELD] })).toBeNull();
  });

  it("says how a payment came, with the bank's reference and who wrote it down", () => {
    expect(paymentDetail(FIRST_PAYMENT)).toBe(
      "Bank transfer, NEFT SAMPLE a1. Written down by Farah Finance",
    );
    const online = { ...FIRST_PAYMENT, method: "gateway" as const, reference: null, by: null };
    expect(paymentDetail(online)).toBe("Paid online");
  });
});
