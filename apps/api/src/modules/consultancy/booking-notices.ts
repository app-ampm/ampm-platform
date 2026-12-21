import { Injectable } from "@nestjs/common";
import { hasDayPassed } from "@ampm/core";

import { ConfigService } from "../admin/config/config.service.js";
import { NoticeSender } from "../admin/notification/notice-sender.js";
import type { BookingMilestoneRow } from "./booking-milestones.repository.js";
import { EnquiriesRepository } from "./enquiries.repository.js";
import type { SiteVisitRow } from "./site-visits.repository.js";

/** What happened to a visit, as its client is told. */
export type VisitChange = "proposed" | "confirmed" | "moved" | "cancelled";
/** What happened to a booking step, as its client is told. */
export type StepChange = "added" | "done";

const MINUTE_MS = 60 * 1000;

/** Whether a visit is today or later in India: one already over is only being written down. */
export function isVisitToCome(visit: Pick<SiteVisitRow, "scheduledAt">, now: Date): boolean {
  return !hasDayPassed(visit.scheduledAt.toISOString().slice(0, 10), now);
}

/**
 * What a client hears of their hotel visits and booking steps (D-265): every login on the account is told,
 * and each notice opens the request, whose Progress shows the visit or the step. Sent after the change
 * commits and best-effort (NoticeSender). The reminders are ClientRemindersService's.
 */
@Injectable()
export class BookingNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly enquiries: EnquiriesRepository,
    private readonly config: ConfigService,
  ) {}

  /**
   * A visit was planned, confirmed, moved or cancelled. One whose day is over tells no one.
   *
   * @example
   * await notices.visit(row, "confirmed");
   */
  async visit(
    visit: Pick<SiteVisitRow, "enquiryId" | "scheduledAt">,
    change: VisitChange,
    now: Date = new Date(),
  ): Promise<void> {
    if (isVisitToCome(visit, now)) await this.toClient(visit.enquiryId, `visit.${change}`);
  }

  /**
   * A booking step was added or done. The team records several in a sitting, so the client is told of the
   * first, and again only once `stepsTogetherMinutes` have gone by: the notice opens the whole list. The
   * `confirmed` step is told by the confirmation itself (`enquiry.confirmed`, D-250).
   */
  async step(
    step: Pick<BookingMilestoneRow, "enquiryId" | "milestoneType">,
    change: StepChange,
    now: Date = new Date(),
  ): Promise<void> {
    if (step.milestoneType === "confirmed") return;
    const key = `booking.step_${change}`;
    await this.send(step.enquiryId, key, async () => {
      const { stepsTogetherMinutes } = await this.config.get("consultancy.client_notices");
      const since = new Date(now.getTime() - stepsTogetherMinutes * MINUTE_MS);
      return this.sender.notToldSince(
        await this.logins(step.enquiryId),
        key,
        step.enquiryId,
        since,
      );
    });
  }

  /** The client's own notice about one of their requests, to every login on the account. */
  async toClient(enquiryId: string, key: string): Promise<void> {
    await this.send(enquiryId, key, () => this.logins(enquiryId));
  }

  private async send(
    enquiryId: string,
    key: string,
    who: () => Promise<readonly string[]>,
  ): Promise<void> {
    const subject = { entityType: "hotel_enquiry", entityId: enquiryId };
    await this.sender.tell(who, key, subject, "consultancy.booking.notice_failed");
  }

  private async logins(enquiryId: string): Promise<string[]> {
    const enquiry = await this.enquiries.findById(enquiryId);
    return enquiry ? this.enquiries.accountClientUserIds(enquiry.accountId) : [];
  }
}
