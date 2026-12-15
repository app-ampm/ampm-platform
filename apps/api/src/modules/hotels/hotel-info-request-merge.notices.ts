import { Injectable } from "@nestjs/common";

import type { MergeApplied } from "./hotel-info-request-merge.writer.js";
import type { LoadedPlan } from "./hotel-info-request-merge-planner.js";
import {
  emailHotelName,
  HotelInfoRequestMailer,
  type MergeNoticeKind,
} from "./hotel-info-request-mailer.js";
import type { RequestRow } from "./hotel-info-requests.repository.js";

/** One notice to send: what it is, and where it goes. */
export interface MergeNoticeTarget {
  readonly kind: MergeNoticeKind;
  readonly address: string;
}

/**
 * Where a merge's notices go (plan §4.6 Then, §9.3), each address once per kind: the thank-you to the
 * address AMPM entered; a changed contact's notice to the address they had; a named contact's notice to
 * the email the merge adopted for them (a contact added, or one whose email changed).
 *
 * @example
 * noticeTargets(row.recipientEmail, applied); // [{ kind: "thanks", address: "gm@hotel.example" }, …]
 */
export function noticeTargets(
  recipientEmail: string | null,
  applied: MergeApplied,
): MergeNoticeTarget[] {
  const targets: MergeNoticeTarget[] = recipientEmail
    ? [{ kind: "thanks", address: recipientEmail }]
    : [];
  for (const write of applied.writes.contacts) {
    if (write.previousEmail)
      targets.push({ kind: "contact_changed", address: write.previousEmail });
    const adoptsEmail = write.values.email !== null && write.values.email !== write.before?.email;
    if (adoptsEmail && write.values.email)
      targets.push({ kind: "named_contact", address: write.values.email });
  }
  const seen = new Set<string>();
  return targets.filter((target) => {
    const key = `${target.kind}:${target.address.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Sends a merge's notices after it committed, best-effort: the mailer never throws, and each carries the
 * reference and the hotel's name only.
 */
@Injectable()
export class HotelInfoRequestMergeNotices {
  constructor(private readonly mailer: HotelInfoRequestMailer) {}

  async send(row: RequestRow, loaded: LoadedPlan, applied: MergeApplied): Promise<void> {
    const hotelName = loaded.newHotel?.name ?? emailHotelName(row);
    for (const target of noticeTargets(row.recipientEmail, applied)) {
      await this.mailer.sendMergeNotice({
        ...target,
        requestId: row.id,
        isTest: row.isTest,
        reference: row.reference,
        hotelName,
      });
    }
  }
}
