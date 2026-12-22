import { describe, expect, it } from "vitest";

import {
  hotelEnquiryClientView,
  hotelEnquiryCreateRequest,
  hotelEnquiryStaffCreateRequest,
  hotelEnquiryEventClientView,
  hotelEnquiryEventCreateRequest,
  hotelEnquiryWithdrawableStatuses,
  isHotelEnquiryWithdrawable,
  HOTEL_ENQUIRY_OPEN_STAGES,
  HOTEL_ENQUIRY_OPEN_STATUSES,
  HOTEL_ENQUIRY_STAGE_STATUSES,
  hotelEnquiryAssignee,
  hotelEnquiryAssigneeList,
  hotelEnquiryListQuery,
  hotelEnquiryPipelineView,
  hotelEnquiryStage,
  hotelEnquiryStageOf,
  hotelEnquiryStatus,
} from "./consultancy.js";

const validClientView = {
  id: "00000000-0000-7000-8000-000000000001",
  hotelId: "00000000-0000-7000-8000-000000000002",
  hotelName: "The Lake Pavilion",
  projectId: null,
  status: "submitted",
  dateFrom: "2027-02-14",
  dateTo: "2027-02-16",
  datesFlexible: false,
  guestEstimate: 120,
  roomsRequired: 40,
  budgetMin: null,
  budgetMax: null,
  functionsSummary: null,
  contactPreference: null,
  notesClient: null,
  requestedServices: [],
  outcome: null,
  proposalAnswer: null,
  answerBy: null,
  submittedAt: "2026-11-04T00:00:00.000Z",
  closedAt: null,
  createdAt: "2026-11-04T00:00:00.000Z",
  updatedAt: "2026-11-04T00:00:00.000Z",
};

describe("hotelEnquiryClientView — no internal field on a client route (AC-05.2)", () => {
  it("accepts a well-formed client view", () => {
    expect(hotelEnquiryClientView.safeParse(validClientView).success).toBe(true);
  });

  it("names the hotel, which a client whose plan has ended may read nowhere else", () => {
    const named = (hotelName: unknown) =>
      hotelEnquiryClientView.safeParse({ ...validClientView, hotelName }).success;
    expect(named(null)).toBe(true); // the hotel's record is gone
    expect(named(undefined)).toBe(false);
  });

  it("carries the day an offer waits for the client's answer, as a day and not a moment", () => {
    const answerBy = (value: unknown) =>
      hotelEnquiryClientView.safeParse({ ...validClientView, answerBy: value }).success;
    expect(answerBy("2027-01-05")).toBe(true);
    expect(answerBy("2027-01-05T00:00:00.000Z")).toBe(false);
  });

  it.each([
    "accountId",
    "requestedByUserId",
    "assignedUserId",
    "serviceAgreementId",
    "notesInternal",
  ])("rejects the internal field %s (additionalProperties:false)", (key) => {
    expect(hotelEnquiryClientView.safeParse({ ...validClientView, [key]: "x" }).success).toBe(
      false,
    );
  });
});

describe("hotelEnquiryEventClientView — no internal event field (AC-05.1)", () => {
  const validEvent = {
    id: "00000000-0000-7000-8000-000000000003",
    eventType: "submitted",
    occurredAt: "2026-11-04T00:00:00.000Z",
    summary: null,
  };

  it("accepts a client event view", () => {
    expect(hotelEnquiryEventClientView.safeParse(validEvent).success).toBe(true);
  });

  it.each(["userId", "internalOnly", "documentId", "enquiryId"])(
    "rejects the internal event field %s",
    (key) => {
      expect(hotelEnquiryEventClientView.safeParse({ ...validEvent, [key]: "x" }).success).toBe(
        false,
      );
    },
  );
});

describe("hotelEnquiryCreateRequest", () => {
  const base = {
    hotelId: "00000000-0000-7000-8000-000000000002",
    dateFrom: "2027-02-14",
    dateTo: "2027-02-16",
    guestEstimate: 100,
  };

  it("defaults the optional fields", () => {
    const parsed = hotelEnquiryCreateRequest.parse(base);
    expect(parsed.datesFlexible).toBe(false);
    expect(parsed.roomsRequired).toBeNull();
    expect(parsed.budgetMin).toBeNull();
    expect(parsed.budgetMax).toBeNull();
  });

  it("refuses dateTo before dateFrom", () => {
    expect(
      hotelEnquiryCreateRequest.safeParse({ ...base, dateFrom: "2027-02-16", dateTo: "2027-02-14" })
        .success,
    ).toBe(false);
  });

  it("rejects an unknown field (strict)", () => {
    expect(hotelEnquiryCreateRequest.safeParse({ ...base, notesInternal: "x" }).success).toBe(
      false,
    );
  });

  it("accepts a budget range and refuses an upper below the lower", () => {
    const money = (minor: number) => ({ minor, currency: "INR" as const });
    expect(
      hotelEnquiryCreateRequest.safeParse({
        ...base,
        budgetMin: money(50_000_000),
        budgetMax: money(80_000_000),
      }).success,
    ).toBe(true);
    expect(
      hotelEnquiryCreateRequest.safeParse({
        ...base,
        budgetMin: money(80_000_000),
        budgetMax: money(50_000_000),
      }).success,
    ).toBe(false);
  });

  it("refuses a budget amount outside the numeric(14,2) range", () => {
    const money = (minor: number) => ({ minor, currency: "INR" as const });
    expect(hotelEnquiryCreateRequest.safeParse({ ...base, budgetMax: money(-1) }).success).toBe(
      false,
    );
    expect(
      hotelEnquiryCreateRequest.safeParse({ ...base, budgetMax: money(100_000_000_000_000) })
        .success,
    ).toBe(false);
  });
});

describe("isHotelEnquiryWithdrawable (CP-09)", () => {
  it("is true for every active pipeline status (7 of them)", () => {
    for (const status of hotelEnquiryWithdrawableStatuses) {
      expect(isHotelEnquiryWithdrawable(status)).toBe(true);
    }
    expect(hotelEnquiryWithdrawableStatuses).toHaveLength(7);
  });

  it("is false for a draft, a confirmed booking and a closed enquiry", () => {
    expect(isHotelEnquiryWithdrawable("draft")).toBe(false);
    expect(isHotelEnquiryWithdrawable("confirmed")).toBe(false);
    expect(isHotelEnquiryWithdrawable("closed")).toBe(false);
  });
});

describe("the staff pipeline's stages", () => {
  it("puts every status in exactly one stage", () => {
    const placed = hotelEnquiryStage.options.flatMap(
      (stage) => HOTEL_ENQUIRY_STAGE_STATUSES[stage],
    );
    expect([...placed].sort()).toEqual([...hotelEnquiryStatus.options].sort());
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("reads a status's stage", () => {
    expect(hotelEnquiryStageOf("submitted")).toBe("new");
    expect(hotelEnquiryStageOf("negotiating")).toBe("with_hotel");
    expect(hotelEnquiryStageOf("proposal_received")).toBe("proposal");
    expect(hotelEnquiryStageOf("closed")).toBe("closed");
  });

  it("needs a count for every stage in the pipeline view", () => {
    const stages = { new: 1, with_hotel: 0, proposal: 0, client_decision: 2, confirmed: 0 };
    const counts = { unassignedOpen: 1, mineOpen: 0 };
    expect(hotelEnquiryPipelineView.safeParse({ stages, ...counts }).success).toBe(false);
    expect(
      hotelEnquiryPipelineView.safeParse({ stages: { ...stages, closed: 4 }, ...counts }).success,
    ).toBe(true);
  });

  it("counts open work only: an outcome is never open", () => {
    expect(HOTEL_ENQUIRY_OPEN_STAGES).toEqual(["new", "with_hotel", "proposal", "client_decision"]);
    expect(HOTEL_ENQUIRY_OPEN_STATUSES).not.toContain("confirmed");
    expect(HOTEL_ENQUIRY_OPEN_STATUSES).not.toContain("closed");
    expect(HOTEL_ENQUIRY_OPEN_STATUSES).toContain("negotiating");
  });
});

describe("who holds an enquiry", () => {
  it("filters the staff queue by the reader's or nobody's, and nothing else", () => {
    expect(hotelEnquiryListQuery.parse({ assignee: "me" }).assignee).toBe("me");
    expect(hotelEnquiryListQuery.parse({ assignee: "unassigned" }).assignee).toBe("unassigned");
    expect(hotelEnquiryListQuery.safeParse({ assignee: "someone" }).success).toBe(false);
  });

  it("lists an assignee as an id and a name only", () => {
    const hema = { id: "018f0000-0000-7000-8000-00000000cafe", name: "Hema Hotels" };
    expect(hotelEnquiryAssigneeList.parse([hema])).toEqual([hema]);
    expect(hotelEnquiryAssignee.safeParse({ ...hema, email: "hotel@example.com" }).success).toBe(
      false,
    );
  });
});

describe("hotelEnquiryStaffCreateRequest (D-229)", () => {
  const base = {
    accountId: "00000000-0000-7000-8000-0000000000a1",
    requesterId: "00000000-0000-7000-8000-0000000000b1",
    hotelId: "00000000-0000-7000-8000-000000000002",
    dateFrom: "2027-02-14",
    dateTo: "2027-02-16",
    guestEstimate: 100,
  };

  it("takes CP-07's request for an account and its client", () => {
    expect(hotelEnquiryStaffCreateRequest.parse(base).requesterId).toBe(base.requesterId);
  });

  it("keeps the request's own checks and needs whom it is for", () => {
    expect(
      hotelEnquiryStaffCreateRequest.safeParse({ ...base, dateTo: "2027-02-13" }).success,
    ).toBe(false);
    const { requesterId: _omitted, ...noRequester } = base;
    expect(hotelEnquiryStaffCreateRequest.safeParse(noRequester).success).toBe(false);
  });
});

describe("hotelEnquiryEventCreateRequest (D-261)", () => {
  it("takes a hotel's reply with the client's own words beside it, trimmed", () => {
    const parsed = hotelEnquiryEventCreateRequest.parse({
      eventType: "hotel_response",
      summary: "Free on the 13th, net 18,000",
      clientSummary: "  Your dates are free.  ",
    });
    expect(parsed.clientSummary).toBe("Your dates are free.");
  });

  it("keeps the client's words off every other type, and off a blank box", () => {
    const entry = (eventType: string, clientSummary: string) =>
      hotelEnquiryEventCreateRequest.safeParse({ eventType, summary: "x", clientSummary });
    expect(entry("negotiation_note", "Good news").success).toBe(false);
    expect(entry("client_update", "Good news").success).toBe(false);
    expect(entry("hotel_response", "   ").success).toBe(false);
  });

  it("needs no words for the client", () => {
    expect(
      hotelEnquiryEventCreateRequest.parse({ eventType: "hotel_response", summary: "Free" })
        .clientSummary,
    ).toBeNull();
  });
});
