import { describe, expect, it, vi } from "vitest";

import type { Prisma } from "../../generated/prisma/client.js";
import type { AuditService } from "../../policy/audit.service.js";
import { staffPrincipal } from "../../policy/testing/staff-principal.js";
import type {
  CorrectionRow,
  HotelInfoRequestCorrectionsRepository,
} from "./hotel-info-request-corrections.repository.js";
import { HotelInfoRequestCorrectionsService } from "./hotel-info-request-corrections.service.js";
import type { HotelInfoRequestsRepository, RequestRow } from "./hotel-info-requests.repository.js";
import { requestRow } from "./testing/info-request-fixtures.js";

/*
 * Marking a hotel's correction dealt with (plan §4.6): who and when are recorded together and cleared
 * together, saying the same again writes nothing, a correction the request does not have is a 404, and the
 * hotel's message never reaches the audit.
 */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000000d1";
const CORRECTION_ID = "0192f1a0-0000-7000-8000-0000000000f1";
const HT = staffPrincipal(["HT"]);
const TX = {} as unknown as Prisma.TransactionClient;
const DONE_AT = new Date("2026-12-20T10:00:00.000Z");
const OPEN: CorrectionRow = {
  id: CORRECTION_ID,
  message: "The lawn seats 400",
  createdAt: new Date("2026-12-19T10:00:00.000Z"),
  handledAt: null,
};

function build(current: CorrectionRow | null = OPEN, request: RequestRow | null = requestRow()) {
  const requests = {
    transaction: vi.fn((work: (tx: Prisma.TransactionClient) => Promise<unknown>) => work(TX)),
    lockById: vi.fn(async () => request),
  };
  const corrections = {
    findOnRequest: vi.fn(async () => current),
    setHandled: vi.fn(async (_id: string, handledAt: Date | null) => ({ ...OPEN, handledAt })),
  };
  const audit = { record: vi.fn(async () => undefined) };
  const service = new HotelInfoRequestCorrectionsService(
    requests as unknown as HotelInfoRequestsRepository,
    corrections as unknown as HotelInfoRequestCorrectionsRepository,
    audit as unknown as AuditService,
  );
  return { service, corrections, audit };
}

describe("HotelInfoRequestCorrectionsService.setHandled", () => {
  it("records who dealt with it and when, and audits it without the hotel's message", async () => {
    const { service, corrections, audit } = build();
    const view = await service.setHandled(REQUEST_ID, CORRECTION_ID, true, HT);
    expect(corrections.setHandled).toHaveBeenCalledWith(
      CORRECTION_ID,
      expect.any(Date),
      HT.userId,
      TX,
    );
    expect(view).toMatchObject({ id: CORRECTION_ID, handledAt: expect.any(String) });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "update", entityId: CORRECTION_ID }),
      TX,
    );
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain("lawn");
  });

  it("puts one back to do, clearing who and when", async () => {
    const { service, corrections } = build({ ...OPEN, handledAt: DONE_AT });
    const view = await service.setHandled(REQUEST_ID, CORRECTION_ID, false, HT);
    expect(corrections.setHandled).toHaveBeenCalledWith(CORRECTION_ID, null, HT.userId, TX);
    expect(view.handledAt).toBeNull();
  });

  it("keeps the first time and audits nothing when it is already as asked", async () => {
    const { service, corrections, audit } = build({ ...OPEN, handledAt: DONE_AT });
    const view = await service.setHandled(REQUEST_ID, CORRECTION_ID, true, HT);
    expect(view.handledAt).toBe(DONE_AT.toISOString());
    expect(corrections.setHandled).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it("answers 404 for a request or a correction that is not there", async () => {
    const missing = build(null);
    await expect(
      missing.service.setHandled(REQUEST_ID, CORRECTION_ID, true, HT),
    ).rejects.toMatchObject({ code: "not_found" });
    const noRequest = build(OPEN, null);
    await expect(
      noRequest.service.setHandled(REQUEST_ID, CORRECTION_ID, true, HT),
    ).rejects.toMatchObject({ code: "not_found" });
    expect(noRequest.corrections.setHandled).not.toHaveBeenCalled();
  });
});
