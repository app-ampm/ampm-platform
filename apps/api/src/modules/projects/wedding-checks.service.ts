import { Injectable } from "@nestjs/common";
import { errors, hasDayPassed, type ErrorDetail } from "@ampm/core";

import { PrincipalService } from "../../policy/principal.service.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";
import { WeddingAccountsRepository } from "./wedding-accounts.repository.js";

/** Leading a wedding is working on it: whoever may edit weddings may be given one. */
export const LEAD_KEY = "projects.wedding_projects.update";

/** The parts of a request that name something else, or a day; a part left out is not checked. */
export interface WeddingParts {
  readonly accountId?: string | undefined;
  /** Whose clients the account must be among; anyone's when left out. */
  readonly clientsOf?: string | undefined;
  readonly projectLeadUserId?: string | undefined;
  readonly destinationId?: string | null | undefined;
  readonly primaryHotelId?: string | null | undefined;
  /** The wedding's last day, when it must still be to come. */
  readonly dateTo?: string | undefined;
}

/**
 * The checks on what a wedding names, shared by creating one and editing it. Each answers with the field
 * and the words to put beside it, and a request with several faults hears of them all at once.
 */
@Injectable()
export class WeddingChecks {
  constructor(
    private readonly accounts: WeddingAccountsRepository,
    private readonly hotels: SavedHotelLinks,
    private readonly principals: PrincipalService,
  ) {}

  /** Refuses the request (400) naming every part that does not hold. */
  async assert(parts: WeddingParts): Promise<void> {
    const found = await Promise.all([
      this.account(parts.accountId, parts.clientsOf),
      this.lead(parts.projectLeadUserId),
      this.destination(parts.destinationId),
      this.hotel(parts.primaryHotelId),
      lastDay(parts.dateTo),
    ]);
    const faults = found.filter((fault): fault is ErrorDetail => fault !== null);
    if (faults.length > 0) throw errors.validation(faults);
  }

  private async account(
    accountId: string | undefined,
    clientsOf: string | undefined,
  ): Promise<ErrorDetail | null> {
    if (accountId === undefined) return null;
    const status = await this.accounts.statusOf(accountId, clientsOf);
    if (status === "prospect" || status === "active") return null;
    const path = "accountId";
    if (status === "suspended") return { path, message: "This client's account is paused" };
    if (status === "closed") return { path, message: "This client's account is closed" };
    return { path, message: "Choose a client" };
  }

  private async lead(userId: string | undefined): Promise<ErrorDetail | null> {
    if (userId === undefined) return null;
    const [lead] = await this.principals.staffHoldingAnywhere(LEAD_KEY, [userId]);
    return lead ? null : { path: "projectLeadUserId", message: "Choose who leads this wedding" };
  }

  private async destination(id: string | null | undefined): Promise<ErrorDetail | null> {
    if (!id || (await this.hotels.destinationExists(id))) return null;
    return { path: "destinationId", message: "Choose a destination" };
  }

  private async hotel(id: string | null | undefined): Promise<ErrorDetail | null> {
    if (!id || (await this.hotels.findHotel(id))) return null;
    return { path: "primaryHotelId", message: "Choose a hotel" };
  }
}

/** A wedding still to plan ends today or later, by India's calendar (D-268). */
function lastDay(day: string | undefined): ErrorDetail | null {
  if (day === undefined || !hasDayPassed(day, new Date())) return null;
  return { path: "dateTo", message: "This day has passed. Enter today or a later day." };
}
