import type { ServiceAgreementClientView } from "@ampm/core";

import { familyWorks, offersOf } from "../family-vendors/family-works";
import {
  LUMEN,
  LUMEN_PRICE,
  MARIGOLD,
  PHOTOGRAPHERS,
  PHOTOGRAPHY_WORK,
} from "../family-vendors/family-vendors.fixtures";
import { PAYMENTS, TO_PAY } from "../own-weddings/family-payment.fixtures";
import { OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { agreementStep, isPaymentFirst, paymentStep, vendorStep } from "./waiting-steps.format";

const NOW = new Date("2026-12-22T06:30:00.000Z");

describe("what waits on the wedding's home beside their yes (D-344)", () => {
  it("asks for what is left of the invoice that waits, by its day", () => {
    expect(paymentStep(PAYMENTS.milestones, NOW)).toEqual({
      label: "Due 4 Jan",
      title: "₹6,50,000 to pay",
      body: "Before the invitations go. Pay it by bank transfer, then tell us.",
      button: "How to pay it",
      href: {
        pathname: "/portal/wedding/payments/[milestoneId]",
        params: { milestoneId: TO_PAY.id },
      },
    });
    expect(paymentStep([TO_PAY], new Date("2027-01-09T06:30:00.000Z"))?.label).toBe(
      "Was due 4 Jan",
    );
    expect(paymentStep([{ ...TO_PAY, dueDate: null }], NOW)?.label).toBe("To pay");
  });

  it("asks for no payment once they have said it is paid, or while no invoice is out", () => {
    expect(paymentStep([{ ...TO_PAY, saidPaidAt: "2026-12-21T06:30:00.000Z" }], NOW)).toBeNull();
    expect(paymentStep([{ ...TO_PAY, status: "pending" }], NOW)).toBeNull();
  });

  it("asks for a yes to an agreement AMPM has sent, and to no other", () => {
    const sent: Pick<ServiceAgreementClientView, "status" | "serviceName" | "fee"> = {
      status: "sent",
      serviceName: "Full management",
      fee: { minor: 15_000_000, currency: "INR" },
    };
    expect(agreementStep([{ ...sent, status: "active" }])).toBeNull();
    expect(agreementStep([sent])).toMatchObject({
      label: "Needs your yes",
      title: "Full management",
      body: "What we’d do for you, for ₹1,50,000. Read it, then accept it.",
      href: "/portal/plan",
    });
    expect(agreementStep([sent, sent])?.body).toMatch(/ One more waits after it\.$/);
  });

  it("asks them to choose where nobody is chosen yet: one by itself, or side by side", () => {
    const works = familyWorks(offersOf([...PHOTOGRAPHERS, MARIGOLD], [LUMEN_PRICE]));
    expect(vendorStep(works, OWN_WEDDING, NOW)).toEqual({
      label: "Yours to choose",
      title: "Choose who takes the photos",
      body: "Three to choose from, ₹4.5 L.",
      button: "Look at them",
      href: {
        pathname: "/portal/wedding/vendors/choose",
        params: { wedding: OWN_WEDDING.id, work: PHOTOGRAPHY_WORK },
      },
    });
    const one = vendorStep(familyWorks(offersOf([LUMEN], [])), OWN_WEDDING, NOW);
    expect(one).toMatchObject({
      body: "One to look at.",
      button: "Look at this one",
      href: {
        pathname: "/portal/wedding/vendors/[optionId]",
        params: { optionId: LUMEN.id, wedding: OWN_WEDDING.id },
      },
    });
  });

  it("says which function the work is for: another's may be settled", () => {
    const open = { ...MARIGOLD, standing: "open", answer: null, canDecide: true } as const;
    expect(vendorStep(familyWorks(offersOf([open], [])), OWN_WEDDING, NOW)?.body).toBe(
      "For Sangeet, 13 February. One to look at.",
    );
  });

  it("puts an invoice before their yes only when it is due by then", () => {
    expect(isPaymentFirst([TO_PAY], "2027-01-04")).toBe(true);
    expect(isPaymentFirst([TO_PAY], "2027-01-03")).toBe(false);
    expect(isPaymentFirst([{ ...TO_PAY, dueDate: null }], "2027-01-04")).toBe(false);
    expect(isPaymentFirst([], "2027-01-04")).toBe(false);
  });

  it("asks nothing of one who only looks, or once somebody is chosen", () => {
    const theirs = { ...LUMEN, canDecide: false };
    expect(vendorStep(familyWorks(offersOf([theirs], [])), OWN_WEDDING, NOW)).toBeNull();
    expect(vendorStep(familyWorks(offersOf([MARIGOLD], [])), OWN_WEDDING, NOW)).toBeNull();
  });
});
