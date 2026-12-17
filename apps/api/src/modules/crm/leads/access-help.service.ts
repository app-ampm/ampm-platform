import { Inject, Injectable } from "@nestjs/common";
import {
  ACCESS_HELP_SOURCE_KEY,
  errors,
  type AccessHelpRequest,
  type AccessHelpResponse,
} from "@ampm/core";

import {
  BOT_CHECK_ADAPTER,
  type BotCheckAdapter,
} from "../../../common/bot-check/bot-check.adapter.js";
import { AppLogger } from "../../../common/logger.service.js";
import { NotificationService } from "../../admin/notification/notification.service.js";
import { PRIVACY_NOTICE_VERSION } from "./lead-constants.js";
import { LeadsRepository, type LeadSourceRef, type LeadWriteData } from "./leads.repository.js";

/** Sales' in-app notice of a new access-help request (the "Leads and demos" topic). */
export const ACCESS_HELP_NOTICE = "crm.access_help_received";

/**
 * AUTH-04 access help (W6 slice 6a, D-230): someone who cannot sign in asks AMPM for help from either
 * sign-in screen. A system-principal write, like the website enquiry: the bot check guards abuse, the
 * request becomes a lead under the `access_help` source with the message as its requirements (a lead
 * activity needs a member of staff), a matching email flags a duplicate for Sales, and Sales are told.
 * It creates no account, and the receipt is the same whoever asks: nothing says whether an account exists.
 */
@Injectable()
export class AccessHelpService {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly notifications: NotificationService,
    private readonly logger: AppLogger,
    @Inject(BOT_CHECK_ADAPTER) private readonly botCheck: BotCheckAdapter,
  ) {}

  async request(
    request: AccessHelpRequest,
    remoteIp: string | undefined,
  ): Promise<AccessHelpResponse> {
    if (!(await this.botCheck.verify(request.botToken, { remoteIp }))) {
      throw errors.validation([
        { path: "botToken", message: "Complete the bot check to continue" },
      ]);
    }
    const source = await this.leads.findActiveSourceByKey(ACCESS_HELP_SOURCE_KEY);
    if (!source) throw errors.internal("The access-help lead source is not configured");
    const duplicateOf = await this.leads.findDuplicateId({ email: request.email, phone: null });
    const leadId = await this.leads.create(accessHelpLead(request, source, duplicateOf));
    // Best-effort and after the lead is saved: a queue hiccup must not fail the request.
    await this.notifySales(leadId).catch(() =>
      this.logger.warn("crm.access_help.notify_failed", { leadId }),
    );
    return { received: true };
  }

  private async notifySales(leadId: string): Promise<void> {
    const recipients = await this.leads.salesRecipientIds();
    await Promise.all(
      recipients.map((recipientId) =>
        this.notifications.queue({
          recipientType: "user",
          recipientId,
          channel: "in_app",
          eventType: ACCESS_HELP_NOTICE,
          templateKey: ACCESS_HELP_NOTICE,
          entityType: "lead",
          entityId: leadId,
        }),
      ),
    );
  }
}

function accessHelpLead(
  request: AccessHelpRequest,
  source: LeadSourceRef,
  duplicateOfLeadId: string | null,
): LeadWriteData {
  return {
    sourceId: source.id,
    status: "new",
    name: request.name,
    email: request.email,
    phone: null,
    contactPreference: "email",
    tentativeDateFrom: null,
    tentativeDateTo: null,
    destinationId: null,
    destinationText: null,
    guestEstimate: null,
    requirements: request.message,
    consentMarketing: false,
    consentAt: new Date(),
    consentNoticeVersion: PRIVACY_NOTICE_VERSION,
    requestedDemo: false,
    ownerUserId: null,
    duplicateOfLeadId,
    createdBy: null,
  };
}
