import type { HotelProposalStatus } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../../db/prisma.service.js";
import { EnquiryInsightsRepository } from "./enquiry-insights.repository.js";

const ENQUIRY = { id: "enq-1", hotelId: "hot-1" };
const HOTEL = { id: "hot-1", name: "The Lake Pavilion" };
const LAST_DAY = new Date("2027-01-05T00:00:00.000Z");

/** The newest shared version of the enquiry's proposal, as Prisma gives it; none when nothing is shared. */
function repository(
  status?: HotelProposalStatus,
  validUntil: Date | null = LAST_DAY,
  hotels: readonly (typeof HOTEL)[] = [HOTEL],
) {
  const rows = status ? [{ enquiryId: ENQUIRY.id, status, validUntil }] : [];
  const prisma = {
    hotelProposal: { findMany: vi.fn(async () => rows) },
    hotel: { findMany: vi.fn(async () => hotels) },
  };
  return new EnquiryInsightsRepository(prisma as unknown as PrismaService);
}

describe("what a client's enquiry says of its proposal", () => {
  it("is the day to answer by while the offer waits for them", async () => {
    expect(await repository("shared").clientExtrasOf(ENQUIRY)).toMatchObject({
      proposalAnswer: null,
      answerBy: "2027-01-05",
    });
  });

  it("has no day where the hotel set none", async () => {
    expect(await repository("shared", null).clientExtrasOf(ENQUIRY)).toMatchObject({
      proposalAnswer: null,
      answerBy: null,
    });
  });

  it.each([
    ["accepted", "accepted"],
    ["declined", "declined"],
    ["revision_requested", "revision_requested"],
    // A replaced version is one AMPM is redoing for them (D-250).
    ["superseded", "revision_requested"],
  ] as const)("is their answer, and no day, once it is %s", async (status, proposalAnswer) => {
    expect(await repository(status).clientExtrasOf(ENQUIRY)).toMatchObject({
      proposalAnswer,
      answerBy: null,
    });
  });

  it("is neither until an offer is shared", async () => {
    expect(await repository().clientExtrasOf(ENQUIRY)).toMatchObject({
      proposalAnswer: null,
      answerBy: null,
    });
  });
});

describe("what a client's enquiry calls its hotel", () => {
  it("is the hotel's name, whether or not a proposal is shared", async () => {
    expect((await repository().clientExtrasOf(ENQUIRY)).hotelName).toBe(HOTEL.name);
    expect((await repository("shared").clientExtrasOf(ENQUIRY)).hotelName).toBe(HOTEL.name);
  });

  it("is nothing once the hotel's record is gone", async () => {
    const gone = repository("shared", LAST_DAY, []);
    expect((await gone.clientExtrasOf(ENQUIRY)).hotelName).toBeNull();
  });

  it("asks for nothing on an empty page", async () => {
    expect((await repository().clientExtrasFor([])).size).toBe(0);
  });
});
