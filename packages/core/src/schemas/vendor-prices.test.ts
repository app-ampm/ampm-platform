import { describe, expect, it } from "vitest";

import { clientVendorProposal } from "./client-vendor-proposals";
import {
  MAX_VENDOR_INCLUSIONS,
  vendorProposalCreateRequest,
  vendorProposalItem,
  vendorProposalShareRequest,
  vendorProposalUpdateRequest,
} from "./vendor-proposals";
import {
  QUOTE_DAYS_REFUSAL,
  vendorQuoteCreateRequest,
  vendorQuoteUpdateRequest,
} from "./vendor-quotes";

const id = (n: number) => `0192f3a0-7d3e-7b1a-9c2f-${String(n).padStart(12, "0")}`;
const [PROPOSAL, OPTION, VENDOR, CATEGORY, LINE] = [id(1), id(2), id(3), id(4), id(5)];
const AT = "2026-12-23T06:00:00.000Z";
const inr = (minor: number) => ({ minor, currency: "INR" });

const firstFault = (error: { issues: { message: string }[] } | undefined) =>
  error?.issues[0]?.message;

describe("what a vendor asks (TW-62, D-332)", () => {
  const quote = { optionId: OPTION, amount: inr(100), receivedOn: "2026-12-20" };

  it("has no last day and no note unless it is given one", () => {
    expect(vendorQuoteCreateRequest.parse(quote)).toEqual({
      ...quote,
      validUntil: null,
      internalNotes: null,
    });
  });

  it("never ends before the day it came, and is never below nothing", () => {
    const early = vendorQuoteCreateRequest.safeParse({ ...quote, validUntil: "2026-12-19" });
    expect(firstFault(early.error)).toBe(QUOTE_DAYS_REFUSAL);
    expect(vendorQuoteCreateRequest.safeParse({ ...quote, amount: inr(-1) }).success).toBe(false);
    const both = { receivedOn: "2026-12-20", validUntil: "2026-12-19" };
    expect(vendorQuoteUpdateRequest.safeParse(both).success).toBe(false);
    // One of the two alone is checked against the stored other by the API.
    expect(vendorQuoteUpdateRequest.safeParse({ validUntil: "2026-12-19" }).success).toBe(true);
    expect(firstFault(vendorQuoteUpdateRequest.safeParse({}).error)).toBe("Nothing to change");
  });
});

describe("what AMPM offers for a vendor's work (TW-39, D-332)", () => {
  const draft = { optionId: OPTION, title: " Photography ", amount: inr(500) };
  const version = {
    id: PROPOSAL,
    optionId: OPTION,
    versionNumber: 1,
    title: "Photography",
    description: null,
    inclusions: ["An album"],
    amount: inr(500),
    validUntil: null,
    status: "draft",
    hasFile: false,
    budgetLine: null,
    shared: null,
    approvalId: null,
    answer: null,
    updatedAt: AT,
  };

  it("leaves the cost out of the request unless it is sent, so that only who may set it is asked", () => {
    const parsed = vendorProposalCreateRequest.parse(draft);
    expect(parsed).toEqual({
      ...draft,
      title: "Photography",
      description: null,
      inclusions: [],
      validUntil: null,
    });
    expect(vendorProposalCreateRequest.parse({ ...draft, cost: null })).toHaveProperty(
      "cost",
      null,
    );
  });

  it("says what is in the price in words, and in a list that ends", () => {
    const many = Array.from({ length: MAX_VENDOR_INCLUSIONS + 1 }, (_, n) => `Thing ${n}`);
    expect(vendorProposalUpdateRequest.safeParse({ inclusions: many }).success).toBe(false);
    expect(vendorProposalUpdateRequest.safeParse({ inclusions: [" "] }).success).toBe(false);
    expect(vendorProposalUpdateRequest.safeParse({ title: "  " }).success).toBe(false);
    expect(vendorProposalUpdateRequest.safeParse({ status: "accepted" }).success).toBe(false);
  });

  it("goes on a line the budget has or on a new one, and never on neither or both", () => {
    const share = (budget: object) => vendorProposalShareRequest.safeParse({ budget }).success;
    expect(share({ lineId: LINE })).toBe(true);
    expect(share({ categoryId: CATEGORY })).toBe(true);
    expect(share({})).toBe(false);
    expect(share({ lineId: LINE, categoryId: CATEGORY })).toBe(false);
  });

  it("has a cost only for who may know it", () => {
    expect("cost" in vendorProposalItem.parse(version)).toBe(false);
    const costed = { ...version, cost: inr(400), margin: inr(100), marginPercent: 20, quote: null };
    expect("cost" in vendorProposalItem.parse(costed)).toBe(true);
    expect(vendorProposalItem.safeParse({ ...version, cost: inr(400) }).success).toBe(false);
  });

  it("sends a family the price and no field of the team's (AC-08.5)", () => {
    const shown = {
      id: PROPOSAL,
      optionId: OPTION,
      vendor: { id: VENDOR, name: "Monsoon Frames" },
      category: { id: CATEGORY, name: "Photography" },
      function: null,
      versionNumber: 1,
      title: "Photography",
      description: null,
      inclusions: [],
      amount: inr(500),
      validUntil: null,
      standing: "waiting",
      hasFile: false,
      sharedAt: AT,
      approval: {
        id: id(9),
        recordType: "vendor_proposal",
        recordId: PROPOSAL,
        title: "Monsoon Frames, photography",
        hotel: null,
        pictureUrl: null,
        amount: inr(500),
        opens: { entityType: "vendor_assignment", entityId: OPTION },
        versionNumber: 1,
        status: "submitted",
        requestedBy: { id: id(7), name: "Meera" },
        requestedAt: AT,
        answerBy: "2026-12-30",
        requiredDecisions: 1,
        decidedAt: null,
        replacedBy: null,
        wedding: { id: id(8), name: "Rhea & Aarav" },
        answers: [],
        approvers: [],
        canDecide: true,
      },
    };
    expect(clientVendorProposal.safeParse(shown).success).toBe(true);
    const internal = {
      cost: inr(1),
      margin: inr(1),
      quote: null,
      status: "shared",
      budgetLine: null,
    };
    for (const [field, value] of Object.entries(internal)) {
      expect(clientVendorProposal.safeParse({ ...shown, [field]: value }).success, field).toBe(
        false,
      );
    }
  });
});
