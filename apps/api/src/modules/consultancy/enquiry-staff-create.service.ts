import { Injectable } from "@nestjs/common";
import type { HotelEnquiryStaffCreateRequest, HotelEnquiryStaffCreateResponse } from "@ampm/core";

import { AuditService } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { EnquiryNotices } from "./enquiry-notices.js";
import { EnquiryRaise } from "./enquiry-raise.service.js";

/**
 * Staff open a hotel enquiry for a client from the client hub (W5 slice 5e, D-229). EnquiryRaise holds
 * the gates (§5.4 create, §7 `draft → submitted` on the client's behalf, the client's entitlement and
 * hotel reach) and submits it as the client's own; this records it and tells the client. An open
 * enquiry the account already has for that hotel is returned, not doubled, and nothing new is recorded.
 */
@Injectable()
export class EnquiryStaffCreate {
  constructor(
    private readonly raise: EnquiryRaise,
    private readonly audit: AuditService,
    private readonly notices: EnquiryNotices,
  ) {}

  async create(
    principal: Principal,
    request: HotelEnquiryStaffCreateRequest,
  ): Promise<HotelEnquiryStaffCreateResponse> {
    const { accountId, requesterId, ...enquiry } = request;
    const { row, existing } = await this.raise.forClient(principal, {
      accountId,
      projectId: null,
      requesterId,
      request: enquiry,
      summary: "Opened by AMPM for the client",
      requesterField: "requesterId",
      hotelField: "hotelId",
      dateField: "dateFrom",
    });
    if (!existing) {
      const after = { accountId, requesterId, hotelId: row.hotelId, status: "submitted" };
      await this.audit.record({
        action: "create",
        entityType: "hotel_enquiry",
        entityId: row.id,
        projectId: row.projectId ?? undefined,
        after,
      });
      await this.notices.openedFor(row.id, requesterId);
    }
    return { enquiryId: row.id, existing };
  }
}
