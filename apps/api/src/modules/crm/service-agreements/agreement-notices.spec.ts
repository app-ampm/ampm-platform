import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import { NoticeSender } from "../../admin/notification/notice-sender.js";
import type { NotificationRepository } from "../../admin/notification/notification.repository.js";
import type { NotificationService } from "../../admin/notification/notification.service.js";
import type { StaffAlertRecipients } from "../../admin/notification/staff-alert-recipients.js";
import type { EnquiryLookupService } from "../../consultancy/enquiry-lookup.service.js";
import { AgreementNotices } from "./agreement-notices.js";
import type { AgreementRow, ServiceAgreementsRepository } from "./service-agreements.repository.js";

const agreement = (hotelEnquiryId: string | null): AgreementRow =>
  ({ id: "agr-1", accountId: "acc-1", hotelEnquiryId }) as unknown as AgreementRow;

function harness(sales: string[] = ["sales-1"], holder: string | null = "ht-1") {
  const queue = vi.fn(async (_n: { recipientId: string }) => ({}));
  const warn = vi.fn();
  const activeHolderOf = vi.fn(async (_id: string) => holder);
  const notices = new AgreementNotices(
    new NoticeSender(
      { queue } as unknown as NotificationService,
      {} as unknown as NotificationRepository,
      { warn } as unknown as AppLogger,
    ),
    {
      accountClientUserIds: vi.fn(async () => ["cr-1", "cr-2"]),
      accountSalesUserIds: vi.fn(async () => sales),
    } as unknown as ServiceAgreementsRepository,
    { activeHolderOf } as unknown as EnquiryLookupService,
    { ids: vi.fn(async () => ["sa-1"]) } as unknown as StaffAlertRecipients,
  );
  const told = () => queue.mock.calls.map(([n]) => n.recipientId);
  return { notices, queue, warn, activeHolderOf, told };
}

describe("AgreementNotices", () => {
  it("tells each client login that an agreement waits for them (D-203)", async () => {
    const { notices, queue, told } = harness();
    await notices.sent(agreement("enq-1"));
    expect(told()).toEqual(["cr-1", "cr-2"]);
    expect(queue.mock.calls[0]?.[0]).toMatchObject({
      templateKey: "agreement.sent",
      entityType: "service_agreement",
      entityId: "agr-1",
    });
  });

  it("tells Sales and the request's holder once it is accepted, opening the client (D-265)", async () => {
    const { notices, queue, told } = harness();
    await notices.accepted(agreement("enq-1"));
    expect(told()).toEqual(["sales-1", "ht-1"]);
    expect(queue.mock.calls[0]?.[0]).toMatchObject({
      templateKey: "agreement.accepted",
      entityType: "client_account",
      entityId: "acc-1",
    });
  });

  it("tells someone who is both only once, and looks for no holder without a hotel request", async () => {
    const both = harness(["ht-1"]);
    await both.notices.accepted(agreement("enq-1"));
    expect(both.told()).toEqual(["ht-1"]);
    const plain = harness();
    await plain.notices.accepted(agreement(null));
    expect(plain.told()).toEqual(["sales-1"]);
    expect(plain.activeHolderOf).not.toHaveBeenCalled();
  });

  it("tells the Super Admins when there is no one in Sales and no one holds the request", async () => {
    const { notices, told } = harness([], null);
    await notices.accepted(agreement("enq-1"));
    expect(told()).toEqual(["sa-1"]);
  });

  it("logs a queue failure instead of failing the client's acceptance", async () => {
    const { notices, queue, warn } = harness();
    queue.mockRejectedValueOnce(new Error("redis down"));
    await expect(notices.accepted(agreement("enq-1"))).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      "crm.agreement.notice_failed",
      expect.objectContaining({ key: "agreement.accepted", entityId: "acc-1" }),
    );
  });
});
