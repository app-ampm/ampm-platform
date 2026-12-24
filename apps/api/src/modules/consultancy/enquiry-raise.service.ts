import { Injectable } from "@nestjs/common";
import { AppError, errors, type HotelEnquiryCreateRequest } from "@ampm/core";
import { canTransition, decide } from "@ampm/policy";

import { PrincipalService } from "../../policy/principal.service.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { HotelsService } from "../hotels/hotels.service.js";
import { WeddingAbout } from "../projects/wedding-about.service.js";
import { assertStayAhead } from "./day-checks.js";
import { EnquiryCreator, type SubmittedEnquiry } from "./enquiry-creator.js";
import { EnquiriesRepository } from "./enquiries.repository.js";

const CREATE_KEY = "consultancy.enquiries.create";

/** A client's request, raised by staff for them; `field` names where a refusal points in the caller's form. */
export interface RaiseForClient {
  readonly accountId: string;
  /** The wedding the conversation it comes from is about; null when nothing says. */
  readonly projectId: string | null;
  readonly requesterId: string;
  readonly request: HotelEnquiryCreateRequest;
  readonly summary: string;
  readonly requesterField: string;
  readonly hotelField: string;
  readonly dateField: string;
}

/**
 * Staff raise a hotel-assistance enquiry for a client, from live chat (W4 slice 4e, D-225) or the client
 * hub (W5 slice 5e, D-229). Two gates: §5.4's create key (SA, SM, HT, PM on their weddings) and §7's
 * `draft → submitted` on the client's behalf, which is SM's or HT's alone. Staff may only open for a
 * client what the client could open themself: the requester must be an active client of the account
 * holding `hotel_assistance` to write, and the hotel must be in that client's reach, as CP-07 decides for
 * their own request. Then it is submitted exactly as theirs would be (EnquiryCreator), the event naming
 * the member of staff, on the wedding it is for (D-347).
 */
@Injectable()
export class EnquiryRaise {
  constructor(
    private readonly creator: EnquiryCreator,
    private readonly enquiries: EnquiriesRepository,
    private readonly principals: PrincipalService,
    private readonly hotels: HotelsService,
    private readonly weddings: WeddingAbout,
  ) {}

  async forClient(principal: Principal, raise: RaiseForClient): Promise<SubmittedEnquiry> {
    const actorId = this.authorise(principal, raise.projectId);
    assertStayAhead(raise.request.dateFrom, raise.dateField);
    const reach = await this.requesterReach(raise);
    await this.hotels.requireHotelInReach(reach, raise.request.hotelId).catch((error: unknown) => {
      if (!(error instanceof AppError) || error.code !== "not_found") throw error;
      throw errors.validation([
        { path: raise.hotelField, message: "This client cannot reach that hotel" },
      ]);
    });
    return this.creator.submit({
      accountId: raise.accountId,
      projectId: await this.weddings.joinedBy(raise.accountId, raise.projectId),
      requesterId: raise.requesterId,
      actorId,
      request: raise.request,
      summary: raise.summary,
    });
  }

  /** §5.4 lets the member of staff create the enquiry and §7 lets them submit it for the client; their id. */
  private authorise(principal: Principal, projectId: string | null): string {
    if (principal.type !== "staff") throw errors.notFound();
    const target = projectId ? { projectId } : {};
    const policy = toPolicyPrincipal(principal);
    if (!decide(policy, CREATE_KEY, target).allowed) {
      throw errors.forbidden("You cannot raise an enquiry for this client");
    }
    if (!canTransition(policy, "hotel_enquiry", "draft", "submitted", target)) {
      throw errors.forbidden("Only Sales or the Hotel team send an enquiry for a client");
    }
    return principal.userId;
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
    return { hotelReach: ent.hotelReach, userId: raise.requesterId };
  }
}
