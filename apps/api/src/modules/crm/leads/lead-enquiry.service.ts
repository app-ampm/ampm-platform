import { Inject, Injectable } from "@nestjs/common";
import { errors, type LeadEnquiryRequest, type LeadEnquiryResponse } from "@ampm/core";

import {
  BOT_CHECK_ADAPTER,
  type BotCheckAdapter,
} from "../../../common/bot-check/bot-check.adapter.js";
import { assertWeddingAhead } from "../wedding-dates.js";
import { buildEnquiryLead, firstName } from "./enquiry-lead.js";
import { EnquirySources } from "./enquiry-sources.js";
import { LeadsRepository } from "./leads.repository.js";
import { SalesNotices } from "./sales-notices.js";

/**
 * The public enquiry form (PUB-06, AC-01). A system-principal write: the visitor has no account, the
 * bot check guards abuse, consent and the notice version are captured where the data enters
 * (security.md), a matching email or phone flags a duplicate for Sales (never refused, never
 * auto-merged, AC-01.6), and Sales is notified. Nothing but the first name is echoed back (AC-01.1).
 */
@Injectable()
export class LeadEnquiryService {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly sources: EnquirySources,
    private readonly sales: SalesNotices,
    @Inject(BOT_CHECK_ADAPTER) private readonly botCheck: BotCheckAdapter,
  ) {}

  async submit(
    request: LeadEnquiryRequest,
    remoteIp: string | undefined,
  ): Promise<LeadEnquiryResponse> {
    // Today's checks only: the website enquiry names no hostname or action (D-189 §7).
    // Before the check, whose answer is good once: a wrong date is put right and sent with the same one.
    assertWeddingAhead(request);
    if (!(await this.botCheck.verify(request.botToken, { remoteIp }))) {
      throw errors.validation([
        { path: "botToken", message: "Complete the bot check to continue" },
      ]);
    }
    const source = await this.sources.resolve(request.source);
    const email = request.email ?? null;
    const phone = request.phone ?? null;
    const duplicateOfLeadId = await this.leads.findDuplicateId({ email, phone });
    const leadId = await this.leads.create(buildEnquiryLead(request, source, duplicateOfLeadId));
    await this.sales.tell(
      leadId,
      request.requestedDemo ? "crm.demo_requested" : "crm.enquiry_received",
    );
    return { firstName: firstName(request.name) };
  }
}
