import type { StaffRoleCode } from "@ampm/core";
import type { PolicyPrincipal } from "@ampm/policy";

import { enquiryMoves } from "./enquiry-moves";

const WEDDING = "018f0000-0000-7000-8000-0000000000b1";
const as = (role: StaffRoleCode, projectIds: readonly string[] = []): PolicyPrincipal => ({
  type: "staff",
  userId: "018f0000-0000-7000-8000-00000000f00d",
  roles: [role],
  projectIds,
});
const plain = { projectId: null } as const;
const onWedding = { projectId: WEDDING } as const;

describe("enquiryMoves", () => {
  it("moves an enquiry on, or closes it, for the hotel team, the next step first", () => {
    expect(enquiryMoves(as("HT"), { ...plain, status: "submitted" })).toEqual([
      "awaiting_hotel",
      "proposal_received",
      "closed",
    ]);
    expect(enquiryMoves(as("HT"), { ...plain, status: "client_decision" })).toEqual([
      "confirmed",
      "proposal_received",
      "closed",
    ]);
  });

  it("lets a Super Admin confirm or close, and leaves the rest to the hotel team (§7)", () => {
    expect(enquiryMoves(as("SA"), { ...plain, status: "submitted" })).toEqual(["closed"]);
    expect(enquiryMoves(as("SA"), { ...plain, status: "client_decision" })).toEqual([
      "confirmed",
      "closed",
    ]);
  });

  it.each(["SM", "FA", "CD", "VC", "RG", "HL"] as const)("offers %s none", (role) => {
    expect(enquiryMoves(as(role), { ...plain, status: "submitted" })).toEqual([]);
    expect(enquiryMoves(as(role, [WEDDING]), { ...onWedding, status: "negotiating" })).toEqual([]);
  });

  it("offers a project manager their own few, on their own wedding only", () => {
    const enquiry = { ...onWedding, status: "negotiating" } as const;
    expect(enquiryMoves(as("PM", [WEDDING]), enquiry)).toEqual(["visit_scheduled", "closed"]);
    expect(enquiryMoves(as("PM"), enquiry)).toEqual([]);
  });

  it("offers nothing on a closed enquiry, or before it is known who reads it", () => {
    expect(enquiryMoves(as("HT"), { ...plain, status: "closed" })).toEqual([]);
    expect(enquiryMoves(null, { ...plain, status: "submitted" })).toEqual([]);
  });
});
