import { hotelEnquiryStatus } from "@ampm/core";

import { proposalFixture } from "./commercial.fixtures";
import { enquiryFixture } from "./consultancy-admin.test-utils";
import {
  ASSIGNED_BADGE,
  UNASSIGNED_BADGE,
  holderBadge,
  holderName,
  holderSpoken,
  ownerCaption,
  shortPersonName,
  newestVersion,
  pipelineLine,
  proposalTitle,
  queueLine,
  staffEnquiryBadge,
  statusWords,
  visitStepState,
  enquiryClientTitle,
  isLiveProposal,
  proposalStanding,
  proposalTag,
} from "./consultancy-admin.format";

describe("staffEnquiryBadge", () => {
  it("names every status in the team's words, never the client's", () => {
    for (const status of hotelEnquiryStatus.options) {
      expect(staffEnquiryBadge[status].label).not.toMatch(/\byour\b/i);
    }
    expect(staffEnquiryBadge.client_decision.label).toBe("Client decision");
  });

  it("tones waiting on the hotel or the client gold, and a confirmed enquiry brown", () => {
    expect(staffEnquiryBadge.awaiting_hotel.tone).toBe("warning");
    expect(staffEnquiryBadge.client_decision.tone).toBe("warning");
    expect(staffEnquiryBadge.confirmed.tone).toBe("success");
    expect(staffEnquiryBadge.closed.tone).toBe("neutral");
  });
});

describe("the holder badges", () => {
  it("marks an enquiry nobody holds as the team's to pick up (gold solid), a held one in hand", () => {
    expect(UNASSIGNED_BADGE).toEqual({ label: "Unassigned", tone: "danger" });
    expect(ASSIGNED_BADGE).toEqual({ label: "Assigned", tone: "info" });
  });
});

describe("who holds an enquiry", () => {
  const HEMA = "018f0000-0000-7000-8000-00000000cafe";
  const held = enquiryFixture({ assignedUserId: HEMA, assignedUserName: "Hema Hotels" });

  it("names the holder in full for the page and a screen reader, and short on a queue chip", () => {
    expect(holderName(held)).toBe("Hema Hotels");
    expect(holderSpoken(held)).toBe("Held by Hema Hotels");
    expect(holderBadge(held)).toEqual({ label: "Hema H.", tone: "info" });
  });

  it("keeps the gold Unassigned while nobody holds it", () => {
    const nobody = enquiryFixture();
    expect(holderName(nobody)).toBeNull();
    expect(holderSpoken(nobody)).toBe("Unassigned");
    expect(holderBadge(nobody)).toBe(UNASSIGNED_BADGE);
  });

  it("says Assigned when the holder's record is gone, never Unassigned", () => {
    const gone = enquiryFixture({ assignedUserId: HEMA, assignedUserName: null });
    expect(holderBadge(gone)).toBe(ASSIGNED_BADGE);
    expect(holderSpoken(gone)).toBe("Assigned");
  });

  it("shortens to the first name and the last name's initial", () => {
    expect(shortPersonName("Sana Verma")).toBe("Sana V.");
    expect(shortPersonName("Asha  Rani Admin")).toBe("Asha A.");
    expect(shortPersonName("Hema")).toBe("Hema");
  });

  it("tells the reader whether the enquiry is theirs, someone's or nobody's", () => {
    expect(ownerCaption(false, false)).toMatch(/nobody/i);
    expect(ownerCaption(true, true)).toBe("It’s yours, and so are its next steps.");
    expect(ownerCaption(true, false)).toBe("Looks after it for the hotel team.");
  });
});

describe("queueLine", () => {
  const pipeline = {
    stages: { new: 1, with_hotel: 0, proposal: 0, client_decision: 1, confirmed: 5, closed: 3 },
    unassignedOpen: 1,
  };

  it("counts what waits on AMPM in words, then how many are open", () => {
    expect(queueLine(7, pipeline)).toBe(
      "Seven to answer, in ivory. Two open, one with nobody on it yet.",
    );
    expect(queueLine(0, pipeline)).toBe("Nothing to answer. Two open, one with nobody on it yet.");
  });

  it("says only what is known", () => {
    expect(queueLine(1, undefined)).toBe("One to answer, in ivory.");
    expect(queueLine(undefined, pipeline)).toBe("Two open, one with nobody on it yet.");
    expect(queueLine(undefined, undefined)).toBeUndefined();
  });
});

describe("pipelineLine", () => {
  const NONE = { new: 0, with_hotel: 0, proposal: 0, client_decision: 0, confirmed: 0, closed: 0 };
  const line = (stages: Partial<typeof NONE>, unassignedOpen: number) =>
    pipelineLine({ stages: { ...NONE, ...stages }, unassignedOpen });

  it("counts the open stages only, never the confirmed or the closed", () => {
    expect(line({ new: 1, client_decision: 1, confirmed: 5, closed: 3 }, 0)).toBe(
      "Two open, each with someone on it",
    );
    expect(line({ confirmed: 5, closed: 3 }, 0)).toBe("No enquiry is open");
  });

  it("says how many nobody has picked up", () => {
    expect(line({ new: 2, with_hotel: 3 }, 1)).toBe("Five open, one with nobody on it yet");
    expect(line({ new: 2, with_hotel: 3 }, 4)).toBe("Five open, four with nobody on them yet");
    expect(line({ new: 2 }, 2)).toBe("Two open, with nobody on them yet");
    expect(line({ new: 1 }, 0)).toBe("One open, and it has someone on it");
  });
});

describe("visitStepState", () => {
  it("puts a live visit on the current step and a completed one behind", () => {
    expect(visitStepState.proposed).toBe("current");
    expect(visitStepState.confirmed).toBe("current");
    expect(visitStepState.completed).toBe("done");
    expect(visitStepState.cancelled).toBe("upcoming");
  });
});

describe("statusWords", () => {
  it("turns a status or outcome into sentence-case words", () => {
    expect(statusWords("no_availability")).toBe("No availability");
    expect(statusWords("done")).toBe("Done");
  });
});

describe("the proposal tracking words", () => {
  it("says where a version stands, with the day it moved", () => {
    expect(proposalStanding({ status: "draft", sharedAt: null, decidedAt: null })).toBe(
      "A draft. The client hasn’t seen it yet.",
    );
    expect(
      proposalStanding({ status: "shared", sharedAt: "2026-11-15T09:00:00.000Z", decidedAt: null }),
    ).toBe("Sent 15 November 2026, waiting for the client’s answer.");
    expect(
      proposalStanding({
        status: "accepted",
        sharedAt: "2026-11-15T09:00:00.000Z",
        decidedAt: "2026-12-01T09:00:00.000Z",
      }),
    ).toBe("Accepted by the client 1 December 2026.");
  });

  it("calls a version a draft until it is sent", () => {
    expect(proposalTitle({ status: "draft", versionNumber: 3 })).toBe("Proposal, draft\u00a03");
    expect(proposalTitle({ status: "shared", versionNumber: 3 })).toBe("Proposal, version\u00a03");
  });

  it("works on the highest version, whatever order they come in", () => {
    const [first, second] = [1, 2].map((versionNumber) => proposalFixture({ versionNumber }));
    expect(newestVersion([second!, first!])).toBe(second);
    expect(newestVersion([first!, second!])).toBe(second);
    expect(newestVersion([])).toBeUndefined();
  });

  it("tags the queue with the newest version, or nothing before the first", () => {
    expect(proposalTag(null)).toBeNull();
    expect(
      proposalTag({
        id: "018f0000-0000-7000-8000-0000000008d1",
        versionNumber: 3,
        status: "revision_requested",
      }),
    ).toEqual({ label: "Proposal 3, changes asked", tone: "danger" });
  });

  it("counts a version as standing until it is superseded or declined", () => {
    expect(isLiveProposal("draft")).toBe(true);
    expect(isLiveProposal("accepted")).toBe(true);
    expect(isLiveProposal("superseded")).toBe(false);
    expect(isLiveProposal("declined")).toBe(false);
  });

  it("names a queue row by its client, else by what is planned", () => {
    expect(enquiryClientTitle({ accountName: "Kapoor family", functionsSummary: "Mehendi" })).toBe(
      "Kapoor family",
    );
    expect(enquiryClientTitle({ accountName: null, functionsSummary: "Mehendi" })).toBe("Mehendi");
    expect(enquiryClientTitle({ accountName: null, functionsSummary: null })).toBe("A client");
  });
});
