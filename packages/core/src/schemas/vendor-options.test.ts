import { describe, expect, it } from "vitest";

import {
  clientVendorOption,
  vendorDecisionRequest,
  vendorNoneRequest,
} from "./client-vendor-options";
import {
  VENDOR_EVIDENCE_REFUSAL,
  VENDOR_OPTIONS_AT_ONCE,
  vendorDecisionOnBehalfRequest,
  vendorOptionCancelRequest,
  vendorOptionItem,
  vendorOptionsCreateRequest,
  vendorOptionsSendRequest,
  vendorOptionUpdateRequest,
} from "./vendor-options";

const id = (n: number) => `0192f3a0-7d3e-7b1a-9c2f-${String(n).padStart(12, "0")}`;
const [OPTION, VENDOR, CATEGORY, PERSON, PAPER] = [id(1), id(2), id(3), id(4), id(5)];
const AT = "2026-12-23T06:00:00.000Z";

const OFFER = {
  id: OPTION,
  vendor: { id: VENDOR, name: "Monsoon Frames", status: "active", baseCity: null, coverUrl: null },
  category: { id: CATEGORY, name: "Photography" },
  function: null,
  scopeText: null,
  status: "option",
  presentedAt: null,
  remindedAt: null,
  isAwaitingReply: false,
  answer: null,
  isPick: false,
  isContactShared: false,
  cancelReason: null,
  internalNotes: null,
  updatedAt: AT,
};
const DAYS = {
  from: "2027-11-20",
  to: "2027-11-22",
  availability: { status: "booked", verifiedAt: AT, isStale: false },
  warnings: ["booked"],
};

const firstFault = (error: { issues: { message: string }[] } | undefined) =>
  error?.issues[0]?.message;

describe("vendors offered to a wedding, as the team's requests carry them (TW-38, D-330)", () => {
  it("adds one vendor, or as many as fit one request, for the whole wedding unless told otherwise", () => {
    expect(vendorOptionsCreateRequest.parse({ vendorIds: [VENDOR], categoryId: CATEGORY })).toEqual(
      { vendorIds: [VENDOR], categoryId: CATEGORY, functionId: null, scopeText: null },
    );
    const many = Array.from({ length: VENDOR_OPTIONS_AT_ONCE }, (_, n) => id(100 + n));
    const request = { vendorIds: many, categoryId: CATEGORY };
    expect(vendorOptionsCreateRequest.safeParse(request).success).toBe(true);
    const tooMany = { ...request, vendorIds: [...many, id(999)] };
    expect(vendorOptionsCreateRequest.safeParse(tooMany).success).toBe(false);
  });

  it("names each vendor and each option once, and at least one", () => {
    const twice = { vendorIds: [VENDOR, VENDOR], categoryId: CATEGORY };
    expect(firstFault(vendorOptionsCreateRequest.safeParse(twice).error)).toBe("Each vendor once");
    expect(vendorOptionsSendRequest.safeParse({ optionIds: [] }).success).toBe(false);
    const { error } = vendorOptionsSendRequest.safeParse({ optionIds: [OPTION, OPTION] });
    expect(firstFault(error)).toBe("Each option once");
  });

  it("changes only what is sent, and clears words that were emptied", () => {
    expect(vendorOptionUpdateRequest.parse({ scopeText: "  " })).toEqual({ scopeText: null });
    expect(vendorOptionUpdateRequest.parse({ functionId: null })).toEqual({ functionId: null });
    expect(firstFault(vendorOptionUpdateRequest.safeParse({}).error)).toBe("Nothing to change");
    expect(vendorOptionUpdateRequest.safeParse({ status: "selected" }).success).toBe(false);
  });

  it("takes one off with a reason only", () => {
    expect(firstFault(vendorOptionCancelRequest.safeParse({ reason: " " }).error)).toBe("Say why");
    expect(vendorOptionCancelRequest.parse({ reason: " Too far " })).toEqual({ reason: "Too far" });
  });

  it("writes an answer down with a note or their message, whatever the answer (P-9)", () => {
    const answer = { decision: "selected", decidedBy: PERSON };
    const bare = vendorDecisionOnBehalfRequest.safeParse({ ...answer, comment: " " });
    expect(firstFault(bare.error)).toBe(VENDOR_EVIDENCE_REFUSAL);
    const noted = vendorDecisionOnBehalfRequest.parse({ ...answer, comment: "Rhea, by phone" });
    expect(noted.comment).toBe("Rhea, by phone");
    const shown = vendorDecisionOnBehalfRequest.parse({ ...answer, evidenceDocumentId: PAPER });
    expect(shown).toEqual({ ...answer, comment: null, evidenceDocumentId: PAPER });
  });
});

describe("one model for each reader (security.md)", () => {
  it("has when a vendor is free only for who reads that", () => {
    expect("days" in vendorOptionItem.parse({ ...OFFER, days: DAYS })).toBe(true);
    expect("days" in vendorOptionItem.parse(OFFER)).toBe(false);
  });

  it("sends a family no field of the team's", () => {
    const shown = {
      id: OPTION,
      vendor: {
        id: VENDOR,
        name: "Monsoon Frames",
        baseCity: "Udaipur",
        serviceArea: null,
        description: null,
        coverUrl: null,
      },
      category: { id: CATEGORY, name: "Photography" },
      function: null,
      scopeText: "Three days of photographs",
      presentedAt: AT,
      standing: "open",
      isPick: true,
      answer: null,
      canDecide: true,
    };
    expect(clientVendorOption.safeParse(shown).success).toBe(true);
    const internal = { internalNotes: "x", cancelReason: "x", status: "option", days: DAYS };
    for (const [field, value] of Object.entries(internal)) {
      expect(clientVendorOption.safeParse({ ...shown, [field]: value }).success, field).toBe(false);
    }
    const rated = { ...shown, vendor: { ...shown.vendor, internalRating: 5 } };
    expect(clientVendorOption.safeParse(rated).success).toBe(false);
  });

  it("lets a family answer with or without words, and name nobody else", () => {
    expect(vendorDecisionRequest.parse({ decision: "declined" })).toEqual({
      decision: "declined",
      comment: null,
    });
    const named = { decision: "selected", decidedBy: PERSON };
    expect(vendorDecisionRequest.safeParse(named).success).toBe(false);
  });

  it("takes none of them only with what is missing, and each vendor once (D-333)", () => {
    const none = (optionIds: string[], comment = "Somebody who films too") =>
      vendorNoneRequest.safeParse({ optionIds, comment });
    expect(none([OPTION, id(9)]).success).toBe(true);
    expect(none([]).success).toBe(false);
    expect(firstFault(none([OPTION, OPTION]).error)).toBe("Each vendor once");
    expect(firstFault(none([OPTION], "  ").error)).toBe("Tell AMPM what is missing");
  });
});
