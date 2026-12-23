import { errors, type HotelInfoRequestStatus } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { Prisma } from "../../generated/prisma/client.js";
import { staffPrincipal } from "../../policy/testing/staff-principal.js";
import type { HotelInfoRequestJournal } from "./hotel-info-request-journal.js";
import type { HotelInfoRequestMailer } from "./hotel-info-request-mailer.js";
import type { HotelInfoRequestReader } from "./hotel-info-request-reader.js";
import { HotelInfoRequestReviewService } from "./hotel-info-request-review.service.js";
import type {
  HotelInfoRequestsRepository,
  LiveRequestRef,
  RequestRow,
} from "./hotel-info-requests.repository.js";

/*
 * The read-only staff review's status moves (plan §4.6; permission-matrix §7 "Hotel information request",
 * lines 504 to 509 and 512): claim and release, request changes, reject, and reopen. Each is written only
 * while the request still holds the status it was read on, with its history event and its audit. The
 * status a move is allowed from is checked here; `@ampm/policy` then checks the caller's role (SA, HT).
 */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000000c1";
const HOTEL_ID = "0192f1a0-0000-7000-8000-0000000000a1";
const OTHER_ID = "0192f1a0-0000-7000-8000-0000000000c2";
const HT = staffPrincipal(["HT"]);
const TX = {} as unknown as Prisma.TransactionClient;

const EXPIRES = new Date("2026-12-24T10:00:00.000Z");

const requestRow = (status: HotelInfoRequestStatus, hotelId: string | null = null): RequestRow =>
  ({
    id: REQUEST_ID,
    status,
    hotelId,
    reference: "HIR-2026-0007",
    expiresAt: EXPIRES,
  }) as unknown as RequestRow;

function build(current: RequestRow) {
  const repo = {
    transaction: vi.fn((work: (tx: Prisma.TransactionClient) => Promise<unknown>) => work(TX)),
    lockById: vi.fn(async (): Promise<RequestRow | null> => current),
    updateIf: vi.fn(async () => 1),
    findLiveForHotel: vi.fn(async (): Promise<LiveRequestRef | null> => null),
  };
  const journal = { event: vi.fn(async () => undefined), record: vi.fn(async () => undefined) };
  const reader = {
    detail: vi.fn(async () => ({})),
    handedBackExpiry: vi.fn(async (): Promise<Date | null> => null),
  };
  const mailer = { sendChangesRequested: vi.fn(async () => "queued" as const) };
  const service = new HotelInfoRequestReviewService(
    repo as unknown as HotelInfoRequestsRepository,
    journal as unknown as HotelInfoRequestJournal,
    reader as unknown as HotelInfoRequestReader,
    mailer as unknown as HotelInfoRequestMailer,
  );
  return { service, repo, journal, reader, mailer };
}

describe("HotelInfoRequestReviewService", () => {
  it("claims a submitted request: in_review, the reviewer, its event and audit", async () => {
    const { service, repo, journal, reader, mailer } = build(requestRow("submitted"));
    await service.claim(REQUEST_ID, HT);
    expect(mailer.sendChangesRequested).not.toHaveBeenCalled();
    expect(repo.updateIf).toHaveBeenCalledWith(
      REQUEST_ID,
      { statuses: ["submitted"] },
      expect.objectContaining({
        status: "in_review",
        reviewerUserId: HT.userId,
        reviewStartedAt: expect.any(Date),
        updatedBy: HT.userId,
      }),
      TX,
    );
    expect(journal.event).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "claimed",
        actor: { kind: "staff", userId: HT.userId },
      }),
      TX,
    );
    expect(journal.record).toHaveBeenCalledWith(
      REQUEST_ID,
      { action: "update", before: { status: "submitted" }, after: { status: "in_review" } },
      TX,
    );
    expect(reader.detail).toHaveBeenCalledWith(REQUEST_ID, HT);
  });

  it("releases a request in review back to submitted, clearing the reviewer", async () => {
    const { service, repo, journal } = build(requestRow("in_review"));
    await service.release(REQUEST_ID, HT);
    expect(repo.updateIf).toHaveBeenCalledWith(
      REQUEST_ID,
      { statuses: ["in_review"] },
      expect.objectContaining({ status: "submitted", reviewerUserId: null, reviewStartedAt: null }),
      TX,
    );
    expect(journal.event).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "released" }),
      TX,
    );
  });

  it("requests changes from submitted or in_review, storing the note", async () => {
    for (const status of ["submitted", "in_review"] as const) {
      const { service, repo, journal, mailer } = build(requestRow(status));
      await service.requestChanges(REQUEST_ID, { note: "Please add the bank details" }, HT);
      expect(repo.updateIf).toHaveBeenCalledWith(
        REQUEST_ID,
        { statuses: [status] },
        expect.objectContaining({
          status: "changes_requested",
          changesRequestedNote: "Please add the bank details",
          changesRequestedAt: expect.any(Date),
        }),
        TX,
      );
      expect(journal.event, status).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "changes_requested" }),
        TX,
      );
      // The hotel is told, best-effort, and the note itself never travels in the email.
      expect(mailer.sendChangesRequested, status).toHaveBeenCalledWith(
        expect.objectContaining({ requestId: REQUEST_ID, reference: "HIR-2026-0007" }),
      );
    }
  });

  it("asks for changes on a link that works again, recorded as more time (D-280)", async () => {
    const { service, repo, journal, reader } = build(requestRow("in_review"));
    const expiresAt = new Date("2027-01-20T10:00:00.000Z");
    reader.handedBackExpiry.mockResolvedValueOnce(expiresAt);
    await service.requestChanges(REQUEST_ID, { note: "Please add the new hall" }, HT);
    expect(repo.updateIf).toHaveBeenCalledWith(
      REQUEST_ID,
      { statuses: ["in_review"] },
      expect.objectContaining({ status: "changes_requested", expiresAt }),
      TX,
    );
    expect(journal.event).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "expiry_extended",
        detail: { from: EXPIRES.toISOString(), to: expiresAt.toISOString() },
      }),
      TX,
    );
  });

  it("asks for no changes on a link past every extension (409), writing and emailing nothing", async () => {
    const { service, repo, journal, reader, mailer } = build(requestRow("submitted"));
    reader.handedBackExpiry.mockRejectedValueOnce(errors.conflict("ended too long ago"));
    await expect(
      service.requestChanges(REQUEST_ID, { note: "Please add the new hall" }, HT),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(repo.updateIf).not.toHaveBeenCalled();
    expect(journal.event).not.toHaveBeenCalled();
    expect(mailer.sendChangesRequested).not.toHaveBeenCalled();
  });

  it("rejects from submitted or in_review, with the reason", async () => {
    for (const status of ["submitted", "in_review"] as const) {
      const { service, repo, journal } = build(requestRow(status));
      await service.reject(REQUEST_ID, { reason: "Duplicate of HIR-2026-0003" }, HT);
      expect(repo.updateIf).toHaveBeenCalledWith(
        REQUEST_ID,
        { statuses: [status] },
        expect.objectContaining({ status: "rejected", rejectReason: "Duplicate of HIR-2026-0003" }),
        TX,
      );
      expect(journal.event, status).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "rejected" }),
        TX,
      );
    }
  });

  it("reopens a merged request to changes_requested, clearing the status-only window and the old note", async () => {
    const { service, repo, journal, mailer } = build(requestRow("merged", HOTEL_ID));
    await service.reopen(REQUEST_ID, {}, HT);
    expect(repo.findLiveForHotel).toHaveBeenCalledWith(HOTEL_ID, TX);
    expect(repo.updateIf).toHaveBeenCalledWith(
      REQUEST_ID,
      { statuses: ["merged"] },
      expect.objectContaining({
        status: "changes_requested",
        statusOnlyUntil: null,
        changesRequestedNote: null,
      }),
      TX,
    );
    expect(journal.event).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ eventType: "reopened" }),
      TX,
    );
    // The hotel is told its answers are wanted again, as for request-changes.
    expect(mailer.sendChangesRequested).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: REQUEST_ID, reference: "HIR-2026-0007" }),
    );
  });

  it("reopens with the reviewer's note, and with a link that works again", async () => {
    const { service, repo, journal, reader } = build(requestRow("merged", HOTEL_ID));
    const expiresAt = new Date("2027-01-20T10:00:00.000Z");
    reader.handedBackExpiry.mockResolvedValueOnce(expiresAt);
    await service.reopen(REQUEST_ID, { note: "Please add the new hall" }, HT);
    expect(repo.updateIf).toHaveBeenCalledWith(
      REQUEST_ID,
      { statuses: ["merged"] },
      expect.objectContaining({ changesRequestedNote: "Please add the new hall", expiresAt }),
      TX,
    );
    expect(journal.event).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "expiry_extended",
        detail: { from: EXPIRES.toISOString(), to: expiresAt.toISOString() },
      }),
      TX,
    );
    const after = { status: "changes_requested", expiresAt: expiresAt.toISOString() };
    expect(journal.record).toHaveBeenCalledWith(REQUEST_ID, expect.objectContaining({ after }), TX);
  });

  it("refuses to reopen while another request is live for the hotel (409), writing nothing", async () => {
    const { service, repo, journal, mailer } = build(requestRow("merged", HOTEL_ID));
    repo.findLiveForHotel.mockResolvedValueOnce({
      id: OTHER_ID,
      reference: "HIR-2026-0008",
      status: "open",
    });
    await expect(service.reopen(REQUEST_ID, {}, HT)).rejects.toMatchObject({ code: "conflict" });
    expect(repo.updateIf).not.toHaveBeenCalled();
    expect(mailer.sendChangesRequested).not.toHaveBeenCalled();
    expect(journal.event).not.toHaveBeenCalled();
  });

  it("refuses a move from the wrong status with 409, writing nothing", async () => {
    const run = (service: HotelInfoRequestReviewService, action: string): Promise<unknown> => {
      if (action === "requestChanges") return service.requestChanges(REQUEST_ID, { note: "x" }, HT);
      if (action === "reject") return service.reject(REQUEST_ID, { reason: "x" }, HT);
      if (action === "release") return service.release(REQUEST_ID, HT);
      if (action === "reopen") return service.reopen(REQUEST_ID, {}, HT);
      return service.claim(REQUEST_ID, HT);
    };
    const cases: readonly [string, HotelInfoRequestStatus][] = [
      ["claim", "open"],
      ["release", "submitted"],
      ["requestChanges", "changes_requested"],
      ["reject", "merged"],
      ["reopen", "open"],
    ];
    for (const [action, status] of cases) {
      const { service, repo } = build(requestRow(status, HOTEL_ID));
      await expect(run(service, action), `${action} from ${status}`).rejects.toMatchObject({
        code: "conflict",
      });
      expect(repo.updateIf, `${action} from ${status}`).not.toHaveBeenCalled();
    }
  });

  it("refuses with 403 a custom role the §7 row does not name", async () => {
    const custom = staffPrincipal([], ["hotels.info_requests.update:all"]);
    const { service, repo } = build(requestRow("submitted"));
    await expect(service.claim(REQUEST_ID, custom)).rejects.toMatchObject({ code: "forbidden" });
    expect(repo.updateIf).not.toHaveBeenCalled();
  });

  it("refuses with 409 when the request moved meanwhile, writing no event", async () => {
    const { service, repo, journal } = build(requestRow("submitted"));
    repo.updateIf.mockResolvedValueOnce(0);
    await expect(service.claim(REQUEST_ID, HT)).rejects.toMatchObject({ code: "conflict" });
    expect(journal.event).not.toHaveBeenCalled();
  });

  it("404s a request that does not exist", async () => {
    const { service, repo } = build(requestRow("submitted"));
    repo.lockById.mockResolvedValueOnce(null);
    await expect(service.claim(REQUEST_ID, HT)).rejects.toMatchObject({ code: "not_found" });
  });
});
