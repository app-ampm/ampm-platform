import type { HotelEnquiryStaffView } from "@ampm/core";

import { isProposalToWrite, nextStep, PIPELINE_STEPS, pipelineIndex } from "./enquiry-next-step";

type Enquiry = Pick<HotelEnquiryStaffView, "status" | "outcome" | "latestProposal">;

const PROPOSAL_ID = "018f0000-0000-7000-8000-0000000008d1";

function enquiry(overrides: Partial<Enquiry> = {}): Enquiry {
  return { status: "submitted", outcome: null, latestProposal: null, ...overrides };
}

const version = (
  versionNumber: number,
  status: NonNullable<Enquiry["latestProposal"]>["status"],
): Enquiry["latestProposal"] => ({ id: PROPOSAL_ID, versionNumber, status });

describe("pipelineIndex", () => {
  it("places each status on its step, and a closed enquiry past them all", () => {
    expect(pipelineIndex("submitted")).toBe(0);
    expect(pipelineIndex("negotiating")).toBe(1);
    expect(pipelineIndex("proposal_received")).toBe(2);
    expect(pipelineIndex("client_decision")).toBe(3);
    expect(pipelineIndex("confirmed")).toBe(4);
    expect(pipelineIndex("closed")).toBe(PIPELINE_STEPS.length);
  });
});

describe("nextStep", () => {
  it("asks the team to read a new enquiry and contact the hotel", () => {
    expect(nextStep(enquiry())).toMatchObject({ title: "A new enquiry", tab: "enquiry" });
  });

  it("waits, quietly, while the hotel's answer is awaited, unless a proposal leads", () => {
    expect(nextStep(enquiry({ status: "awaiting_hotel" }))).toMatchObject({
      title: "Waiting for the hotel",
      tab: "enquiry",
      isOurs: false,
    });
    expect(
      nextStep(enquiry({ status: "awaiting_hotel", latestProposal: version(1, "draft") })),
    ).toMatchObject({ title: "Version 1 is a draft", isOurs: true });
    expect(nextStep(enquiry({ status: "response_received" })).title).toBe("With the hotel");
  });

  it("asks for the client's proposal once the hotel has quoted", () => {
    expect(nextStep(enquiry({ status: "proposal_received" }))).toMatchObject({
      title: "Draft the client’s proposal",
      tab: "enquiry",
    });
  });

  it("follows the newest proposal: a draft to send, changes to make, the client to wait on", () => {
    expect(nextStep(enquiry({ latestProposal: version(3, "draft") })).title).toBe(
      "Version 3 is a draft",
    );
    expect(
      nextStep(
        enquiry({ status: "client_decision", latestProposal: version(2, "revision_requested") }),
      ),
    ).toMatchObject({ title: "The client asked for changes", tab: "enquiry" });
    expect(
      nextStep(enquiry({ status: "client_decision", latestProposal: version(2, "shared") })),
    ).toMatchObject({
      title: "Waiting for the client",
      detail: "Version 2 is with them to accept, decline or ask for changes.",
    });
    expect(
      nextStep(enquiry({ status: "client_decision", latestProposal: version(2, "accepted") })),
    ).toMatchObject({ title: "The client accepted version 2", tab: "booking" });
  });

  it("says a closed enquiry's outcome and sends nowhere", () => {
    expect(nextStep(enquiry({ status: "closed", outcome: "no_availability" }))).toMatchObject({
      title: "Closed, no availability",
      tab: null,
    });
  });

  it("puts a confirmed booking's work on its milestones", () => {
    expect(
      nextStep(enquiry({ status: "confirmed", latestProposal: version(1, "accepted") })),
    ).toMatchObject({ title: "Booking confirmed", tab: "booking" });
  });

  it("is AMPM's to take only while nobody else is being waited on", () => {
    expect(nextStep(enquiry()).isOurs).toBe(true);
    // The hotel has answered: that is there to be passed on.
    expect(nextStep(enquiry({ status: "response_received" })).isOurs).toBe(true);
    expect(nextStep(enquiry({ status: "negotiating" })).isOurs).toBe(false);
    const sent = enquiry({ status: "client_decision", latestProposal: version(2, "shared") });
    expect(nextStep(sent).isOurs).toBe(false);
    expect(nextStep(enquiry({ status: "confirmed" })).isOurs).toBe(false);
    expect(nextStep(enquiry({ status: "closed", outcome: "booked" })).isOurs).toBe(false);
  });
});

describe("isProposalToWrite", () => {
  it("is so once the hotel has quoted, and after the client said no", () => {
    expect(isProposalToWrite(enquiry({ status: "proposal_received" }))).toBe(true);
    const declined = enquiry({ status: "client_decision", latestProposal: version(1, "declined") });
    expect(isProposalToWrite(declined)).toBe(true);
  });

  it("is not before that, while one stands, or once it is over", () => {
    expect(isProposalToWrite(enquiry())).toBe(false);
    const standing = enquiry({ status: "client_decision", latestProposal: version(1, "shared") });
    expect(isProposalToWrite(standing)).toBe(false);
    expect(isProposalToWrite(enquiry({ status: "closed", outcome: "declined" }))).toBe(false);
  });
});
