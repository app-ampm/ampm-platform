import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import type { NotificationService } from "../admin/notification/notification.service.js";
import type { StaffAlertRecipients } from "../admin/notification/staff-alert-recipients.js";
import { EnquiryNotices } from "./enquiry-notices.js";

interface Queued {
  recipientId: string;
  templateKey: string;
  entityType: string;
  entityId: string;
}

function harness(fail = false) {
  const queue = vi.fn(async (_n: Queued) => {
    if (fail) throw new Error("redis down");
    return { suppressed: false };
  });
  const ids = vi.fn(async () => ["sa-1", "ht-1"]);
  const warn = vi.fn();
  const notices = new EnquiryNotices(
    { queue } as unknown as NotificationService,
    { ids } as unknown as StaffAlertRecipients,
    { warn } as unknown as AppLogger,
  );
  const sent = () => queue.mock.calls.map(([n]) => [n.recipientId, n.templateKey, n.entityId]);
  return { notices, queue, ids, warn, sent };
}

describe("EnquiryNotices (Flow 2, D-203)", () => {
  it("puts a submitted enquiry in the Hotel team's queue", async () => {
    const { notices, ids, sent } = harness();
    await notices.submitted("enq-1");
    expect(ids).toHaveBeenCalledWith(["SA", "HT"]);
    expect(sent()).toEqual([
      ["sa-1", "enquiry.submitted", "enq-1"],
      ["ht-1", "enquiry.submitted", "enq-1"],
    ]);
  });

  it("tells the new owner of an assignment, and no one of an unassignment", async () => {
    const { notices, sent } = harness();
    await notices.assigned("enq-1", "ht-2");
    await notices.assigned("enq-1", null);
    expect(sent()).toEqual([["ht-2", "enquiry.assigned", "enq-1"]]);
  });

  it("tells the owner of the client's decision, or the team while no one owns it", async () => {
    const owned = harness();
    await owned.notices.decided("enq-1", "ht-2", "accepted");
    expect(owned.sent()).toEqual([["ht-2", "enquiry.proposal_accepted", "enq-1"]]);
    expect(owned.ids).not.toHaveBeenCalled();
    const unowned = harness();
    await unowned.notices.decided("enq-1", null, "revision_requested");
    expect(unowned.sent().map(([who, key]) => [who, key])).toEqual([
      ["sa-1", "enquiry.proposal_revision_requested"],
      ["ht-1", "enquiry.proposal_revision_requested"],
    ]);
  });

  it("logs a queue failure instead of failing the change", async () => {
    const { notices, warn } = harness(true);
    await expect(notices.submitted("enq-1")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      "consultancy.enquiry.notice_failed",
      expect.objectContaining({ key: "enquiry.submitted", enquiryId: "enq-1" }),
    );
  });
});
