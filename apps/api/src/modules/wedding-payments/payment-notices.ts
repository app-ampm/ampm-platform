import { Injectable } from "@nestjs/common";
import { indiaDate } from "@ampm/core";

import { storedDay } from "../../db/stored-times.js";
import { NoticeSender } from "../admin/notification/notice-sender.js";
import { StaffAlertRecipients } from "../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";

/** What a wedding's family is told of a milestone, by template key. */
type FamilyNotice =
  | "payment.invoice_sent"
  | "payment.invoice_paid"
  | "payment.due_soon"
  | "payment.late"
  | "payment.received";

const FAILURE = "payments.notice_failed";
/** A payment older than this is being put on record, and the family knows of it already. */
const NEWS_DAYS = 14;

/**
 * What is said of a wedding's payments (permission-matrix §8, D-325): the family hears that an invoice came, that
 * it is due or late, and that their money arrived; whoever runs the wedding hears that a milestone was paid.
 * Finance hears that a family says it has paid (D-326), and of a supplier's bill that came once a wedding was closed
 * (D-449). Sent after the change commits; one that cannot be queued is logged and never fails the change.
 */
@Injectable()
export class PaymentNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** An invoice came. Where all of it was paid before, they are not told how to pay it. */
  invoiceSent(projectId: string, milestoneId: string, isPaid: boolean): Promise<void> {
    const key = isPaid ? "payment.invoice_paid" : "payment.invoice_sent";
    return this.toFamily(projectId, milestoneId, key);
  }

  reminded(
    projectId: string,
    milestoneId: string,
    key: Extract<FamilyNotice, "payment.due_soon" | "payment.late">,
  ): Promise<void> {
    return this.toFamily(projectId, milestoneId, key);
  }

  /** Their money arrived. One paid long ago, written down now, is news to nobody. */
  async received(
    projectId: string,
    milestoneId: string,
    paidOn: string,
    now: Date = new Date(),
  ): Promise<void> {
    if (storedDay(paidOn) < indiaDate(now, -NEWS_DAYS)) return;
    await this.toFamily(projectId, milestoneId, "payment.received");
  }

  /** A milestone is paid: whoever runs the wedding hears it, unless they wrote it down themselves. */
  async milestonePaid(projectId: string, leadUserId: string, actorId: string): Promise<void> {
    if (leadUserId === actorId) return;
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(async () => [leadUserId], "payment.milestone_paid", wedding, FAILURE);
  }

  /** A family says it has paid: everybody in Finance hears it, since any of them may look in the bank. */
  async saidPaid(projectId: string): Promise<void> {
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(() => this.staff.ids(["FA"]), "payment.said_paid", wedding, FAILURE);
  }

  /** A bill on a wedding that is closed changes what it cost after its final account: Finance and the Super Admins look. */
  async billAfterClosing(projectId: string, actorId: string): Promise<void> {
    const wedding = { entityType: "wedding_project", entityId: projectId };
    const others = async () => (await this.staff.ids(["FA", "SA"])).filter((id) => id !== actorId);
    await this.sender.tell(others, "final_account.late_bill", wedding, FAILURE);
  }

  private async toFamily(projectId: string, milestoneId: string, key: FamilyNotice): Promise<void> {
    const milestone = { entityType: "payment_milestone", entityId: milestoneId };
    const family = async () => (await this.records.familyOf(projectId)).map(({ id }) => id);
    await this.sender.tell(family, key, milestone, FAILURE);
  }
}
