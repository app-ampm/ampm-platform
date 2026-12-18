import { Injectable } from "@nestjs/common";
import { hotelEnquiryListQuery } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { recordScope } from "../../db/scoping.js";
import type { Principal } from "../../policy/principal.types.js";
import { EnquiriesRepository } from "./enquiries.repository.js";

/**
 * The staff dashboard's enquiry card (TW-01, D-233): the enquiries waiting on AMPM, counted by the same
 * query and scope as the queue's `waiting=ampm` list the card opens, so the two always agree.
 */
@Injectable()
export class EnquiryCounts {
  constructor(private readonly enquiries: EnquiriesRepository) {}

  async waitingOnAmpm(
    principal: Principal,
    access: Access,
  ): Promise<{ waiting: number; hotelReplied: number }> {
    const scope = recordScope(principal, access.scope).where;
    const waiting = hotelEnquiryListQuery.parse({ waiting: "ampm" });
    const replied = hotelEnquiryListQuery.parse({ status: "response_received" });
    const [all, fromHotels] = await Promise.all([
      this.enquiries.countStaff(scope, waiting),
      this.enquiries.countStaff(scope, replied),
    ]);
    return { waiting: all, hotelReplied: fromHotels };
  }
}
