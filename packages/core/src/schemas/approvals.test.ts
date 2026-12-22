import { describe, expect, it } from "vitest";

import {
  approvalDecisionRequest,
  approvalListQuery,
  approvalOnBehalfRequest,
  approvalProgress,
  approvalRecordType,
  approvalsPolicy,
  requiredDecisions,
} from "./approvals";
import { hotelProposalShareRequest } from "./hotel-proposals";

const ID = "0197a000-0000-7000-8000-000000000001";
const FILE = "0197a000-0000-7000-8000-000000000002";

/** The field a refusal names, or null when it is taken. */
const faultOf = (result: {
  success: boolean;
  error?: { issues: readonly { path: PropertyKey[] }[] };
}) => (result.success ? null : (result.error?.issues[0]?.path.join(".") ?? ""));

describe("approvalDecisionRequest", () => {
  it("takes a yes with no words, and keeps the words it is given", () => {
    expect(approvalDecisionRequest.parse({ decision: "approved" })).toEqual({
      decision: "approved",
      comment: null,
    });
    expect(approvalDecisionRequest.parse({ decision: "approved", comment: "  " }).comment).toBe(
      null,
    );
    expect(
      approvalDecisionRequest.parse({ decision: "rejected", comment: " Too far " }).comment,
    ).toBe("Too far");
  });

  it("asks why when the answer is not a yes, on the comment", () => {
    for (const decision of ["rejected", "revision_requested"]) {
      expect(faultOf(approvalDecisionRequest.safeParse({ decision }))).toBe("comment");
      expect(faultOf(approvalDecisionRequest.safeParse({ decision, comment: " " }))).toBe(
        "comment",
      );
    }
  });
});

describe("approvalOnBehalfRequest (AC-06.6)", () => {
  const yes = { approverUserId: ID, decision: "approved" };

  it("takes a note or a document, and either will do", () => {
    expect(approvalOnBehalfRequest.parse({ ...yes, comment: "On our call" }).comment).toBe(
      "On our call",
    );
    expect(
      approvalOnBehalfRequest.parse({ ...yes, evidenceDocumentId: FILE }).evidenceDocumentId,
    ).toBe(FILE);
  });

  it("refuses neither, naming the note", () => {
    expect(faultOf(approvalOnBehalfRequest.safeParse(yes))).toBe("comment");
  });

  it("wants the family's words for a no even with a document", () => {
    const no = { ...yes, decision: "rejected", evidenceDocumentId: FILE };
    expect(faultOf(approvalOnBehalfRequest.safeParse(no))).toBe("comment");
  });

  it("must say whose answer it is", () => {
    const nobody = { decision: "approved", comment: "On our call" };
    expect(faultOf(approvalOnBehalfRequest.safeParse(nobody))).toBe("approverUserId");
  });
});

describe("the policy", () => {
  it("asks one person for every kind of record until AMPM says two (R6, Q5)", () => {
    const policy = approvalsPolicy.parse({});
    for (const type of approvalRecordType.options) expect(requiredDecisions(policy, type)).toBe(1);
    const both = approvalsPolicy.parse({ hotelProposalDecisions: 2 });
    expect(requiredDecisions(both, "hotel_proposal")).toBe(2);
    expect(requiredDecisions(both, "budget_line")).toBe(1);
  });

  it("never asks for more people than a family has", () => {
    expect(approvalsPolicy.safeParse({ hotelProposalDecisions: 3 }).success).toBe(false);
    expect(approvalsPolicy.safeParse({ hotelProposalDecisions: 0 }).success).toBe(false);
  });
});

describe("approvalProgress", () => {
  it("counts the ones who said yes, of those who must", () => {
    const answers = [{ decision: "approved" }, { decision: "revision_requested" }] as const;
    expect(approvalProgress({ answers, requiredDecisions: 2 })).toEqual({ yes: 1, of: 2 });
  });
});

describe("approvalListQuery", () => {
  it("lists both states when none is asked for, and refuses what it does not know", () => {
    expect(approvalListQuery.parse({})).toEqual({ limit: 50 });
    expect(approvalListQuery.safeParse({ state: "late" }).success).toBe(false);
    expect(approvalListQuery.safeParse({ approver: ID }).success).toBe(false);
  });
});

describe("hotelProposalShareRequest", () => {
  it("still takes a share with no body, as the app sends today", () => {
    expect(hotelProposalShareRequest.parse(undefined)).toEqual({});
    expect(hotelProposalShareRequest.parse({ answerBy: "2027-02-12" })).toEqual({
      answerBy: "2027-02-12",
    });
    expect(hotelProposalShareRequest.safeParse({ answerBy: "soon" }).success).toBe(false);
  });
});
