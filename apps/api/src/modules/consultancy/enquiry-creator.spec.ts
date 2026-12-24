import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../../db/prisma.service.js";
import { EnquiryCreator, type EnquirySubmission } from "./enquiry-creator.js";
import type { EnquiryDraftsRepository } from "./enquiry-drafts.repository.js";
import type { EnquiryEventsRepository } from "./enquiry-events.repository.js";
import type { EnquiryNotices } from "./enquiry-notices.js";
import type { EnquiriesRepository } from "./enquiries.repository.js";
import { makeEnquiryRow } from "./enquiry.fixtures.js";

const SUBMISSION: EnquirySubmission = {
  accountId: "acc-1",
  projectId: "wed-1",
  requesterId: "usr-1",
  actorId: "usr-1",
  summary: null,
  services: ["negotiation"],
  request: {
    hotelId: "hot-1",
    dateFrom: "2027-02-14",
    dateTo: "2027-02-16",
    datesFlexible: false,
    guestEstimate: 100,
    roomsRequired: null,
    budgetMin: null,
    budgetMax: null,
    functionsSummary: null,
    contactPreference: null,
    notesClient: null,
  },
};

/** The creator over stub repositories: the open enquiry it finds first, then what a re-read finds. */
function setup(open: ReturnType<typeof makeEnquiryRow>[], moved: number) {
  const findOpen = vi.fn();
  for (const row of open) findOpen.mockResolvedValueOnce(row);
  findOpen.mockResolvedValue(null);
  const enquiries = {
    findOpenForAccountHotel: findOpen,
    findById: vi.fn(async (id: string) => makeEnquiryRow({ id, status: "submitted" })),
    create: vi.fn(async () => makeEnquiryRow({ id: "new", status: "draft" })),
  };
  const events = { create: vi.fn(async () => undefined) };
  const notices = { submitted: vi.fn(async () => undefined) };
  const drafts = { rewrite: vi.fn(async () => moved) };
  const prisma = { $transaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}) };
  const creator = new EnquiryCreator(
    enquiries as unknown as EnquiriesRepository,
    events as unknown as EnquiryEventsRepository,
    notices as unknown as EnquiryNotices,
    prisma as unknown as PrismaService,
    drafts as unknown as EnquiryDraftsRepository,
  );
  return { creator, enquiries, events, notices, drafts };
}

describe("EnquiryCreator drafts (W5 slice 5c)", () => {
  it("saves a new draft with no event and no notice", async () => {
    const { creator, enquiries, events, notices } = setup([], 0);
    const result = await creator.submit({ ...SUBMISSION, asDraft: true });
    expect(result.existing).toBe(false);
    expect(enquiries.create).toHaveBeenCalledWith(
      expect.objectContaining({
        // A draft is its client's alone, so it is on no wedding until it is sent (D-347).
        projectId: null,
        status: "draft",
        submittedAt: null,
        requestedServices: ["negotiation"],
      }),
      "usr-1",
      expect.anything(),
    );
    expect(events.create).not.toHaveBeenCalled();
    expect(notices.submitted).not.toHaveBeenCalled();
  });

  it("sends the account's draft for the hotel rather than opening a second", async () => {
    const { creator, enquiries, events, notices, drafts } = setup(
      [makeEnquiryRow({ id: "draft-1", status: "draft" })],
      1,
    );
    const result = await creator.submit(SUBMISSION);
    expect(result).toMatchObject({ existing: false, row: { id: "draft-1" } });
    expect(drafts.rewrite).toHaveBeenCalledWith(
      "draft-1",
      expect.objectContaining({ requestedServices: ["negotiation"] }),
      { projectId: "wed-1" },
      "usr-1",
      expect.anything(),
    );
    expect(enquiries.create).not.toHaveBeenCalled();
    expect(events.create).toHaveBeenCalledTimes(1);
    expect(notices.submitted).toHaveBeenCalledWith("draft-1");
  });

  it("keeps a draft's services when a rewrite names none", async () => {
    const draft = makeEnquiryRow({
      id: "draft-1",
      status: "draft",
      requestedServices: ["site_visit"],
    });
    const { creator, drafts } = setup([draft], 1);
    await creator.submit({ ...SUBMISSION, services: undefined, asDraft: true });
    expect(drafts.rewrite).toHaveBeenCalledWith(
      "draft-1",
      expect.objectContaining({ requestedServices: ["site_visit"] }),
      null,
      "usr-1",
      expect.anything(),
    );
  });

  it("returns the enquiry a raced send made, untouched and unannounced", async () => {
    const sent = makeEnquiryRow({ id: "draft-1", status: "submitted" });
    const { creator, events, notices } = setup(
      [makeEnquiryRow({ id: "draft-1", status: "draft" }), sent],
      0,
    );
    const result = await creator.submit(SUBMISSION);
    expect(result).toEqual({ row: sent, existing: true });
    expect(events.create).not.toHaveBeenCalled();
    expect(notices.submitted).not.toHaveBeenCalled();
  });

  it("is a conflict when the draft was discarded meanwhile", async () => {
    const { creator } = setup([makeEnquiryRow({ id: "draft-1", status: "draft" })], 0);
    await expect(creator.submit(SUBMISSION)).rejects.toMatchObject({ code: "conflict" });
  });
});
