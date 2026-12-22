import type { HotelProposalStatus } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../../db/prisma.service.js";
import { EnquiryInsightsRepository } from "./enquiry-insights.repository.js";

const ENQUIRY = "enq-1";
const LAST_DAY = new Date("2027-01-05T00:00:00.000Z");

/** The newest shared version of the enquiry's proposal, as Prisma gives it; none when nothing is shared. */
function repository(status?: HotelProposalStatus, validUntil: Date | null = LAST_DAY) {
  const rows = status ? [{ enquiryId: ENQUIRY, status, validUntil }] : [];
  const prisma = { hotelProposal: { findMany: vi.fn(async () => rows) } };
  return new EnquiryInsightsRepository(prisma as unknown as PrismaService);
}

describe("what a client's enquiry says of its proposal", () => {
  it("is the day to answer by while the offer waits for them", async () => {
    expect(await repository("shared").answerFor(ENQUIRY)).toEqual({
      proposalAnswer: null,
      answerBy: "2027-01-05",
    });
  });

  it("has no day where the hotel set none", async () => {
    expect(await repository("shared", null).answerFor(ENQUIRY)).toEqual({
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
    expect(await repository(status).answerFor(ENQUIRY)).toEqual({ proposalAnswer, answerBy: null });
  });

  it("is neither until an offer is shared", async () => {
    expect(await repository().answerFor(ENQUIRY)).toEqual({ proposalAnswer: null, answerBy: null });
    expect((await repository().answersFor([ENQUIRY])).size).toBe(0);
  });
});
