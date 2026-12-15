import type { HotelInfoRequestStatus } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { Prisma } from "../../generated/prisma/client.js";
import { staffPrincipal } from "../../policy/testing/staff-principal.js";
import type { HotelInfoRequestContributorsRepository } from "./hotel-info-request-contributors.repository.js";
import { HotelInfoRequestContributorsService } from "./hotel-info-request-contributors.service.js";
import type { HotelInfoRequestJournal } from "./hotel-info-request-journal.js";
import type { HotelInfoRequestReader } from "./hotel-info-request-reader.js";
import type { HotelInfoRequestsRepository, RequestRow } from "./hotel-info-requests.repository.js";

/*
 * Removing a contributor from a request, as a member of staff (plan §4.3): under the request's row lock it
 * marks the person removed, ends the sessions that carried them, and records a `person_removed` event and
 * its audit. The request must still be live; a closed (terminal) one, a person not on the request, or one
 * already removed is refused and nothing is written.
 */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000000d1";
const PERSON_ID = "0192f1a0-0000-7000-8000-0000000000e1";
const HT = staffPrincipal(["HT"]);
const TX = {} as unknown as Prisma.TransactionClient;

const requestRow = (status: HotelInfoRequestStatus): RequestRow =>
  ({ id: REQUEST_ID, status }) as unknown as RequestRow;

function build(
  current: RequestRow,
  person: { id: string; removedAt: Date | null } | null = { id: PERSON_ID, removedAt: null },
  openSessions: string[] = ["sess-1", "sess-2"],
) {
  const requests = {
    transaction: vi.fn((work: (tx: Prisma.TransactionClient) => Promise<unknown>) => work(TX)),
    lockById: vi.fn(async (): Promise<RequestRow | null> => current),
  };
  const contributors = {
    findOnRequest: vi.fn(async () => person),
    remove: vi.fn(async () => undefined),
    openSessionsOf: vi.fn(async () => openSessions),
    endSessions: vi.fn(async () => undefined),
  };
  const journal = { event: vi.fn(async () => undefined), record: vi.fn(async () => undefined) };
  const reader = { detail: vi.fn(async () => ({})) };
  const service = new HotelInfoRequestContributorsService(
    requests as unknown as HotelInfoRequestsRepository,
    contributors as unknown as HotelInfoRequestContributorsRepository,
    journal as unknown as HotelInfoRequestJournal,
    reader as unknown as HotelInfoRequestReader,
  );
  return { service, requests, contributors, journal, reader };
}

describe("HotelInfoRequestContributorsService.remove", () => {
  it("removes a live contributor: marks them removed, ends their sessions, event and audit", async () => {
    const { service, contributors, journal, reader } = build(requestRow("in_review"));
    await service.remove(REQUEST_ID, PERSON_ID, HT);
    expect(contributors.remove).toHaveBeenCalledWith(PERSON_ID, HT.userId, expect.any(Date), TX);
    expect(contributors.endSessions).toHaveBeenCalledWith(
      ["sess-1", "sess-2"],
      expect.any(Date),
      TX,
    );
    expect(journal.event).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "person_removed",
        actor: { kind: "staff", userId: HT.userId },
        detail: { personId: PERSON_ID },
      }),
      TX,
    );
    expect(journal.record).toHaveBeenCalledWith(
      REQUEST_ID,
      { action: "update", after: { removedPersonId: PERSON_ID } },
      TX,
    );
    expect(reader.detail).toHaveBeenCalledWith(REQUEST_ID, HT);
  });

  it("removes a contributor of a request still awaiting the hotel's changes", async () => {
    const { service, contributors } = build(requestRow("changes_requested"));
    await service.remove(REQUEST_ID, PERSON_ID, HT);
    expect(contributors.remove).toHaveBeenCalled();
  });

  it("404s when the person is not on the request, writing nothing", async () => {
    const { service, contributors, journal } = build(requestRow("submitted"), null);
    await expect(service.remove(REQUEST_ID, PERSON_ID, HT)).rejects.toMatchObject({
      code: "not_found",
    });
    expect(contributors.remove).not.toHaveBeenCalled();
    expect(journal.event).not.toHaveBeenCalled();
  });

  it("409s a contributor already removed, writing nothing", async () => {
    const { service, contributors } = build(requestRow("submitted"), {
      id: PERSON_ID,
      removedAt: new Date(),
    });
    await expect(service.remove(REQUEST_ID, PERSON_ID, HT)).rejects.toMatchObject({
      code: "conflict",
    });
    expect(contributors.remove).not.toHaveBeenCalled();
  });

  it("409s when the request is closed (terminal), writing nothing", async () => {
    for (const status of ["merged", "rejected", "revoked"] as const) {
      const { service, contributors } = build(requestRow(status));
      await expect(service.remove(REQUEST_ID, PERSON_ID, HT), status).rejects.toMatchObject({
        code: "conflict",
      });
      expect(contributors.remove, status).not.toHaveBeenCalled();
    }
  });

  it("404s a request that does not exist", async () => {
    const { service, requests } = build(requestRow("submitted"));
    requests.lockById.mockResolvedValueOnce(null);
    await expect(service.remove(REQUEST_ID, PERSON_ID, HT)).rejects.toMatchObject({
      code: "not_found",
    });
  });
});
