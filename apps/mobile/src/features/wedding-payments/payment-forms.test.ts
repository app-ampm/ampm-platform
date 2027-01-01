import { setToday } from "../../test/clock";
import { FLOWERS, rupees } from "../wedding-budget/wedding-budget.test-utils";
import { TODAY } from "../weddings/weddings.test-utils";
import { billBody, billChanges, checkBill, draftFromBill, NO_LINE } from "./bill-form";
import { checkInvoice, draftFromInvoice, invoiceBody, invoiceChanges } from "./invoice-form";
import {
  checkMilestone,
  draftFromMilestone,
  milestoneBody,
  milestoneChanges,
} from "./milestone-form";
import { checkPaid, draftFromLeft, isOverpaid, paidBody } from "./payment-form";
import {
  ASKED,
  FLORIST_BILL,
  INVOICE,
  PALACE_BILL,
  PLANNED,
  REST,
} from "./wedding-payments.test-utils";

const NOW = new Date(TODAY);
const faults = (errors: Readonly<Record<string, string | undefined>>) =>
  Object.fromEntries(Object.entries(errors).filter(([, fault]) => fault !== undefined));

beforeEach(() => setToday(TODAY));

describe("a milestone's form", () => {
  it("needs a name alone, since how much and by when may both wait", () => {
    const empty = draftFromMilestone(null);
    expect(faults(checkMilestone(empty, false))).toEqual({ name: "Say what it is for" });
    expect(milestoneBody({ ...empty, name: "  The rest  " })).toEqual({
      name: "The rest",
      amount: null,
      dueDate: null,
    });
  });

  it("asks for an amount once money has come on it, and never takes nothing for one", () => {
    const draft = { ...draftFromMilestone(PLANNED), amount: "" };
    expect(checkMilestone(draft, true).amount).toBeDefined();
    expect(checkMilestone({ ...draft, amount: "0" }, false).amount).toBe(
      "Enter an amount above zero",
    );
  });

  it("sends only what changed", () => {
    const draft = draftFromMilestone(PLANNED);
    expect(milestoneChanges(draft, PLANNED)).toEqual({});
    expect(milestoneChanges({ ...draft, amount: "3,50,000" }, PLANNED)).toEqual({
      amount: rupees(350_000),
    });
  });
});

describe("an invoice's form", () => {
  it("starts from what the milestone asks for, by the same day", () => {
    expect(draftFromInvoice(PLANNED)).toMatchObject({
      number: "",
      issueDate: "2026-11-06",
      dueDate: "2027-01-10",
      amount: "300000",
    });
    expect(draftFromInvoice(REST)).toMatchObject({ amount: "", dueDate: "" });
  });

  it("needs its number, its days in order and an amount", () => {
    const draft = { ...draftFromInvoice(REST), dueDate: "2026-11-01" };
    expect(Object.keys(faults(checkInvoice(draft)))).toEqual(["number", "amount", "dueDate"]);
  });

  it("sends an empty note as none, and an edit only what changed", () => {
    const draft = { ...draftFromInvoice(ASKED), notes: " " };
    expect(invoiceBody(draft).internalNotes).toBeNull();
    expect(invoiceChanges(draft, ASKED)).toEqual({ internalNotes: null });
    expect(invoiceChanges(draftFromInvoice(ASKED), ASKED)).toEqual({});
  });
});

describe("a bill's form", () => {
  it("asks who it is from, by its side, and refuses a day still to come", () => {
    const draft = { ...draftFromBill("vendor"), issueDate: "2026-11-07" };
    expect(checkBill(draft, "vendor", "2026-11-06")).toMatchObject({
      vendorName: "Say who the vendor is",
      hotelId: undefined,
      issueDate: "That day is still to come",
    });
    expect(checkBill(draft, "hotel", "2026-11-06")).toMatchObject({
      vendorName: undefined,
      hotelId: "Choose the hotel",
    });
  });

  it("sends its supplier by side, and no line where none was chosen", () => {
    expect(billBody(draftFromBill(PALACE_BILL), "hotel").supplier).toEqual({
      party: "hotel",
      hotelId: PALACE_BILL.supplier.hotelId,
    });
    const draft = draftFromBill(FLORIST_BILL);
    expect(billBody(draft, "vendor")).toMatchObject({
      supplier: { party: "vendor", name: "Marigold Lane" },
      lineId: FLOWERS.id,
      cost: rupees(120_000),
    });
    expect(billChanges({ ...draft, lineId: NO_LINE }, FLORIST_BILL)).toEqual({ lineId: null });
  });
});

describe("the form for money that moved", () => {
  it("starts with all that is left, today, by bank transfer", () => {
    expect(draftFromLeft(rupees(250_000))).toEqual({
      amount: "250000",
      paidOn: "2026-11-06",
      method: "bank_transfer",
      reference: "",
    });
    expect(draftFromLeft(null).amount).toBe("");
    expect(draftFromLeft(rupees(0)).amount).toBe("");
  });

  const DRAFT = { ...draftFromLeft(rupees(250_000)), paidOn: "2026-11-05", reference: "UTR 1" };

  it("needs the reference, and a day that has been", () => {
    expect(faults(checkPaid(DRAFT, {}, NOW))).toEqual({});
    expect(checkPaid({ ...DRAFT, reference: " " }, {}, NOW).reference).toBe("Enter the reference");
    expect(checkPaid({ ...DRAFT, paidOn: "2026-11-07" }, {}, NOW).paidOn).toBe(
      "That day is still to come",
    );
    expect(checkPaid(DRAFT, { earliest: "2026-11-06" }, NOW).paidOn).toBe(
      "It can’t be before 6 November 2026",
    );
  });

  it("refuses to give back more than is left, and lets more than is owed come in", () => {
    const more = { ...DRAFT, amount: "3,00,000" };
    expect(checkPaid(more, { most: rupees(250_000) }, NOW).amount).toBe(
      "That is more than is left of it",
    );
    expect(checkPaid(more, {}, NOW).amount).toBeUndefined();
    expect(isOverpaid(more.amount, rupees(250_000))).toBe(true);
    expect(isOverpaid("250000", rupees(250_000))).toBe(false);
    expect(isOverpaid("250000", null)).toBe(false);
  });

  it("sends the reference as it was printed, without the spaces around it", () => {
    expect(paidBody({ ...DRAFT, reference: "  UTR 1 " })).toEqual({
      amount: rupees(250_000),
      paidOn: "2026-11-05",
      method: "bank_transfer",
      reference: "UTR 1",
    });
  });
});

it("keeps an invoice's own amount where the milestone's was changed after it", () => {
  const milestone = { ...ASKED, amount: rupees(900_000) };
  expect(draftFromInvoice(milestone).amount).toBe(String(INVOICE.amount.minor / 100));
});
