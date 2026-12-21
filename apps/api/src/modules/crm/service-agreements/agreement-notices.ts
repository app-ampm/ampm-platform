import { Injectable } from "@nestjs/common";

import { NoticeSender, type NoticeSubject } from "../../admin/notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../../admin/notification/staff-alert-recipients.js";
import { EnquiryLookupService } from "../../consultancy/enquiry-lookup.service.js";
import { type AgreementRow, ServiceAgreementsRepository } from "./service-agreements.repository.js";

/**
 * The notices of a paid agreement: the client's when it waits for their acceptance (D-203), and AMPM's when
 * they have accepted it (D-265), since a chargeable step waits until someone activates it. Sent after the
 * move commits and best-effort (NoticeSender).
 */
@Injectable()
export class AgreementNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly agreements: ServiceAgreementsRepository,
    private readonly enquiries: EnquiryLookupService,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** AMPM sent the agreement: each client login on the account is told. */
  async sent(agreement: AgreementRow): Promise<void> {
    await this.tell(
      () => this.agreements.accountClientUserIds(agreement.accountId),
      "agreement.sent",
      { entityType: "service_agreement", entityId: agreement.id },
    );
  }

  /**
   * The client accepted it: the account's Sales is told, with whoever holds the hotel request it is for;
   * the Super Admins when there is neither, so it never waits unseen. It opens the client's account, where
   * the agreement is activated.
   */
  async accepted(agreement: AgreementRow): Promise<void> {
    await this.tell(() => this.whoActivates(agreement), "agreement.accepted", {
      entityType: "client_account",
      entityId: agreement.accountId,
    });
  }

  private async whoActivates(agreement: AgreementRow): Promise<readonly string[]> {
    const { accountId, hotelEnquiryId } = agreement;
    const [sales, holder] = await Promise.all([
      this.agreements.accountSalesUserIds(accountId),
      hotelEnquiryId ? this.enquiries.activeHolderOf(hotelEnquiryId) : null,
    ]);
    const people = new Set(holder ? [...sales, holder] : sales);
    return people.size > 0 ? [...people] : this.staff.ids(SUPER_ADMIN_ALERT_ROLES);
  }

  private async tell(
    who: () => Promise<readonly string[]>,
    key: string,
    subject: NoticeSubject,
  ): Promise<void> {
    await this.sender.tell(who, key, subject, "crm.agreement.notice_failed");
  }
}
