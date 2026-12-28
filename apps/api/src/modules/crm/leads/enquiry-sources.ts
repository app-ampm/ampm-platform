import { Injectable } from "@nestjs/common";
import { ACCESS_HELP_SOURCE_KEY, errors } from "@ampm/core";

import { DEFAULT_SOURCE_KEY } from "./lead-constants.js";
import { LeadsRepository, type LeadSourceRef } from "./leads.repository.js";

/** Where a form on the website says it came from. */
@Injectable()
export class EnquirySources {
  constructor(private readonly leads: LeadsRepository) {}

  /** The requested campaign source if it is active, otherwise `website`; a missing source is a 500. */
  async resolve(key: string | undefined): Promise<LeadSourceRef> {
    // Access help is its own form's source (D-230), never a campaign key on the website enquiry.
    const campaign = key && key !== ACCESS_HELP_SOURCE_KEY ? key : undefined;
    const requested = campaign ? await this.leads.findActiveSourceByKey(campaign) : null;
    const resolved = requested ?? (await this.leads.findActiveSourceByKey(DEFAULT_SOURCE_KEY));
    if (!resolved) throw errors.internal("No active lead source is configured");
    return resolved;
  }
}
