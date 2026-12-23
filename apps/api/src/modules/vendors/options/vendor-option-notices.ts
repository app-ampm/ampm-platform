import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../../admin/notification/notice-sender.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import type { VendorOptionRow } from "./vendor-options.repository.js";

const FAILURE = "vendors.notice_failed";

/**
 * What the team hears of a wedding's vendors (user flow 4, D-330), sent after the change commits. The family's own
 * notices come with its pages of vendors (slice 4e), so that each opens something.
 */
@Injectable()
export class VendorOptionNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
  ) {}

  /**
   * The family said something of a vendor, or of its price: whoever offered it, sent it or asked about it, and whoever
   * runs the wedding hear, except the one who wrote the answer down.
   */
  async answered(
    { projectId, createdBy, presentedBy }: VendorOptionRow,
    recordedBy: string | null,
    askedBy: string | null = null,
  ): Promise<void> {
    const who = async () => {
      const seats = await this.records.teamsOf([projectId]);
      const leads = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
      const people = new Set([createdBy, presentedBy, askedBy, ...leads]);
      return [...people].filter((id) => id !== null && id !== recordedBy).map(String);
    };
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(who, "vendor.answered", wedding, FAILURE);
  }
}
