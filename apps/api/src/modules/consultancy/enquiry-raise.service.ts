import { Injectable } from "@nestjs/common";
import { AppError, errors, type HotelEnquiryCreateRequest } from "@ampm/core";
import { decide } from "@ampm/policy";

import { PrincipalService } from "../../policy/principal.service.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { HotelsService } from "../hotels/hotels.service.js";
import { EnquiryCreator, type SubmittedEnquiry } from "./enquiry-creator.js";
import { EnquiriesRepository } from "./enquiries.repository.js";

const CREATE_KEY = "consultancy.enquiries.create";

/** A client's request, raised by staff for them; `field` names where a refusal points in the caller's form. */
export interface RaiseForClient {
  readonly accountId: string;
  readonly projectId: string | null;
  readonly requesterId: string;
  readonly request: HotelEnquiryCreateRequest;
  readonly summary: string;
  readonly requesterField: string;
  readonly hotelField: string;
}

/**
 * Staff raise a hotel-assistance enquiry for a client (W4 slice 4e from live chat, D-225; §5.4: SA, SM,
 * HT create, PM on their weddings). Staff may only open for a client what the client could open
 * themself: the requester must be an active client of the account holding `hotel_assistance` to write,
 * and the hotel must be in that client's reach, as CP-07 decides for their own request. Then it is
 * submitted exactly as theirs would be (EnquiryCreator), the event naming the member of staff.
 */
@Injectable()
export class EnquiryRaise {
  constructor(
    private readonly creator: EnquiryCreator,
    private readonly enquiries: EnquiriesRepository,
    private readonly principals: PrincipalService,
    private readonly hotels: HotelsService,
  ) {}

  async forClient(principal: Principal, raise: RaiseForClient): Promise<SubmittedEnquiry> {
    if (principal.type !== "staff") throw errors.notFound();
    const target = raise.projectId ? { projectId: raise.projectId } : {};
    if (!decide(toPolicyPrincipal(principal), CREATE_KEY, target).allowed) {
      throw errors.forbidden("You cannot raise an enquiry for this client");
    }
    const reach = await this.requesterReach(raise);
    await this.hotels.requireHotelInReach(reach, raise.request.hotelId).catch((error: unknown) => {
      if (!(error instanceof AppError) || error.code !== "not_found") throw error;
      throw errors.validation([
        { path: raise.hotelField, message: "This client cannot reach that hotel" },
      ]);
    });
    return this.creator.submit({
      accountId: raise.accountId,
      requesterId: raise.requesterId,
      actorId: principal.userId,
      request: raise.request,
      summary: raise.summary,
    });
  }

  /** The requester's hotel reach, once they are shown to be a client of the account who may ask. */
  private async requesterReach(raise: RaiseForClient) {
    const refuse = (message: string) =>
      errors.validation([{ path: raise.requesterField, message }]);
    if ((await this.enquiries.accountIdForUser(raise.requesterId)) !== raise.accountId) {
      throw refuse("That person is not a client of this account");
    }
    const ent = await this.principals.clientEntitlements(raise.requesterId);
    const module = "hotel_assistance";
    if (!ent?.modules.includes(module) || ent.readOnlyModules.includes(module)) {
      throw refuse("This client cannot request hotel assistance");
    }
    return ent.hotelReach;
  }
}
