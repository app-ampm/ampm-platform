import { describe, expect, it } from "vitest";

import { Prisma } from "../../../generated/prisma/client.js";
import { buildTermsPatch, termsAuditImage, type AgreementTerms } from "./agreement-terms.js";

const CURRENT: AgreementTerms = {
  scopeText: "Negotiate the rates",
  feeAmount: new Prisma.Decimal("25000.00"),
  feeStructure: "fixed",
  termsVersion: "2026-11",
};

describe("editing a draft agreement's terms (D-274)", () => {
  it("changes only what was sent", () => {
    expect(buildTermsPatch({ termsVersion: null })).toEqual({ termsVersion: null });
    const { feeAmount } = buildTermsPatch({ fee: { minor: 3_000_000, currency: "INR" } });
    expect(feeAmount?.toString()).toBe("30000");
  });

  it("keeps every term before and after for the audit, the fee included", () => {
    const patch = { feeAmount: new Prisma.Decimal("30000"), termsVersion: null };
    const before = {
      scopeText: "Negotiate the rates",
      fee: "25000",
      feeStructure: "fixed",
      termsVersion: "2026-11",
    };
    expect(termsAuditImage(CURRENT, patch)).toEqual({
      before,
      after: { ...before, fee: "30000", termsVersion: null },
    });
  });
});
