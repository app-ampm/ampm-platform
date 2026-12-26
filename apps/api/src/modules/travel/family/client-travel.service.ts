import { Injectable } from "@nestjs/common";
import { errors, type ClientHouseholdTravel, type ClientTravel, type Journey } from "@ampm/core";

import type { Principal } from "../../../policy/principal.types.js";
import { ClientGuestsService } from "../../guests/family/client-guests.service.js";
import { GuestSettingsRepository } from "../../guests/guest-settings.repository.js";
import { EVERY_ANSWER } from "../../guests/who-comes.js";
import { ClientWeddingsService } from "../../projects/client-weddings.service.js";
import { TravelRepository, type HomeAt } from "../travel.repository.js";
import { toJourney } from "../travel.view.js";
import { toClientHouseholdTravel, toClientTravelNumbers } from "./client-travel.view.js";

/**
 * How a wedding's guests come and go home, for its own family (CP-31, CP-32, permission-matrix §6 "Travel and
 * transport", D-391). They read it with their guests, once AMPM shows them those. A demo prospect has none of it.
 */
@Injectable()
export class ClientTravelService {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly settings: GuestSettingsRepository,
    private readonly guests: ClientGuestsService,
    private readonly travel: TravelRepository,
  ) {}

  async numbers(principal: Principal, projectId: string): Promise<ClientTravel> {
    if (principal.type !== "client") throw errors.notFound();
    await this.weddings.requireOwn(principal, projectId);
    if (!(await this.settings.isShownToFamily(projectId))) return { numbers: null };
    const [journeys, untold] = await Promise.all([
      this.journeys(projectId),
      this.travel.missing(projectId, "arrival"),
    ]);
    return { numbers: toClientTravelNumbers(journeys, untold.length) };
  }

  /** One household, which `ClientGuestsService` has shown to be theirs to read. */
  async household(principal: Principal, at: HomeAt): Promise<ClientHouseholdTravel> {
    const household = await this.guests.household(principal, at);
    return toClientHouseholdTravel(household, await this.journeys(at.projectId, at.householdId));
  }

  private async journeys(projectId: string, householdId?: string): Promise<Journey[]> {
    const rows = await this.travel.list(projectId, EVERY_ANSWER, householdId);
    return rows.map((row) => toJourney(row, true));
  }
}
