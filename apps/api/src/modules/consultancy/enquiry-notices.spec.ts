import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import { NoticeSender } from "../admin/notification/notice-sender.js";
import type { NotificationRepository } from "../admin/notification/notification.repository.js";
import type { NotificationService } from "../admin/notification/notification.service.js";
import type { StaffAlertRecipients } from "../admin/notification/staff-alert-recipients.js";
import type { EnquiriesRepository } from "./enquiries.repository.js";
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
  const accountClientUserIds = vi.fn(async () => ["cr-1", "cr-2"]);
  const notices = new EnquiryNotices(
    new NoticeSender(
      { queue } as unknown as NotificationService,
      {} as unknown as NotificationRepository,
      { warn } as unknown as AppLogger,
    ),
    { ids } as unknown as StaffAlertRecipients,
    { accountClientUserIds } as unknown as EnquiriesRepository,
  );
  const sent = () => queue.mock.calls.map(([n]) => [n.recipientId, n.templateKey, n.entityId]);
  return { notices, queue, ids, warn, sent, accountClientUserIds };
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

  it("tells every client login of an update AMPM wrote them (D-261)", async () => {
    const { notices, sent, accountClientUserIds } = harness();
    await notices.updated("acc-1", "enq-1");
    expect(accountClientUserIds).toHaveBeenCalledWith("acc-1");
    expect(sent()).toEqual([
      ["cr-1", "enquiry.status_changed", "enq-1"],
      ["cr-2", "enquiry.status_changed", "enq-1"],
    ]);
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

  it("also tells whoever asked a wedding's family, once, and never who wrote it down (D-317)", async () => {
    const asked = harness();
    await asked.notices.decided("enq-1", "ht-2", "accepted", { askedBy: "sa-1", writtenBy: null });
    expect(asked.sent().map(([who]) => who)).toEqual(["ht-2", "sa-1"]);
    const same = harness();
    await same.notices.decided("enq-1", "ht-2", "accepted", { askedBy: "ht-2", writtenBy: null });
    expect(same.sent().map(([who]) => who)).toEqual(["ht-2"]);
    const wrote = harness();
    await wrote.notices.decided("enq-1", null, "declined", { askedBy: "sa-1", writtenBy: "sa-1" });
    expect(wrote.sent().map(([who]) => who)).toEqual(["ht-1"]);
  });

  it("tells the owner, or the team, of a client's comment on a proposal (D-228)", async () => {
    const owned = harness();
    await owned.notices.commented("enq-1", "ht-2");
    expect(owned.sent()).toEqual([["ht-2", "proposal.comment_from_client", "enq-1"]]);
    const unowned = harness();
    await unowned.notices.commented("enq-1", null);
    expect(unowned.sent().map(([who]) => who)).toEqual(["sa-1", "ht-1"]);
  });

  it("tells every client login on the account of AMPM's comment, opening the proposal", async () => {
    const { notices, queue, accountClientUserIds, sent } = harness();
    await notices.answered("acc-1", "prop-1");
    expect(accountClientUserIds).toHaveBeenCalledWith("acc-1");
    expect(sent()).toEqual([
      ["cr-1", "proposal.comment_from_ampm", "prop-1"],
      ["cr-2", "proposal.comment_from_ampm", "prop-1"],
    ]);
    expect(queue.mock.calls[0]?.[0].entityType).toBe("hotel_proposal");
  });

  it("tells every client login of a shared proposal, opening it (D-250)", async () => {
    const { notices, queue, sent } = harness();
    await notices.shared("acc-1", "prop-2");
    expect(sent()).toEqual([
      ["cr-1", "proposal.shared", "prop-2"],
      ["cr-2", "proposal.shared", "prop-2"],
    ]);
    expect(queue.mock.calls[0]?.[0].entityType).toBe("hotel_proposal");
  });

  it("tells the client an enquiry AMPM opened for them (D-229)", async () => {
    const { notices, queue, sent } = harness();
    await notices.openedFor("enq-1", "cr-1");
    expect(sent()).toEqual([["cr-1", "enquiry.opened_for_you", "enq-1"]]);
    expect(queue.mock.calls[0]?.[0].entityType).toBe("hotel_enquiry");
  });

  it("logs a queue failure instead of failing the change", async () => {
    const { notices, warn } = harness(true);
    await expect(notices.submitted("enq-1")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      "consultancy.enquiry.notice_failed",
      expect.objectContaining({ key: "enquiry.submitted", entityId: "enq-1" }),
    );
  });
});
