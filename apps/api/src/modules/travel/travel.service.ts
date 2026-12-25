import { Injectable } from "@nestjs/common";
import {
  errors,
  type HomesWithoutTravelPage,
  type HomesWithoutTravelQuery,
  type HouseholdTravel,
  type WeddingTravel,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { answersInReach, assertReadsWhoComes } from "../guests/guest-reach.js";
import { homesOf, pageOfHomes } from "../guests/homes-by-name.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { TravelRepository, type HomeAt } from "./travel.repository.js";
import { toJourney, toTraveller } from "./travel.view.js";

/**
 * How a wedding's guests come and go home (TW-56, D-386): every journey that stands, those of one household, and which
 * homes come and have not said how. That list is worked out each time, never stored.
 */
@Injectable()
export class TravelService {
  constructor(
    private readonly records: WeddingRecords,
    private readonly travel: TravelRepository,
  ) {}

  async read(principal: Principal, access: Access, projectId: string): Promise<WeddingTravel> {
    await this.records.require(principal, access, projectId);
    const answers = answersInReach(principal);
    const rows = await this.travel.list(projectId, answers);
    const journeys = rows.map((row) => toJourney(row, answers !== null));
    return { journeys, missing: answers && (await this.countMissing(projectId)) };
  }

  async ofHome(principal: Principal, access: Access, at: HomeAt): Promise<HouseholdTravel> {
    const { dateFrom, dateTo } = await this.records.require(principal, access, at.projectId);
    const answers = answersInReach(principal);
    const [people, rows] = await Promise.all([
      this.travel.peopleOf(at, answers),
      this.travel.list(at.projectId, answers, at.householdId),
    ]);
    if (!people) throw errors.notFound();
    return {
      wedding: { dateFrom: isoDay(dateFrom), dateTo: isoDay(dateTo) },
      people: people.map((guest) => toTraveller(guest, answers !== null)),
      journeys: rows.map((row) => toJourney(row, answers !== null)),
    };
  }

  async waiting(
    principal: Principal,
    access: Access,
    projectId: string,
    { direction, ...query }: HomesWithoutTravelQuery,
  ): Promise<HomesWithoutTravelPage> {
    await this.records.require(principal, access, projectId);
    assertReadsWhoComes(principal);
    const rows = await this.travel.missing(projectId, direction);
    return pageOfHomes(
      homesOf(rows, () => ({})),
      query,
    );
  }

  private async countMissing(projectId: string): Promise<{ arrival: number; departure: number }> {
    const [arrival, departure] = await Promise.all([
      this.travel.missing(projectId, "arrival"),
      this.travel.missing(projectId, "departure"),
    ]);
    return { arrival: arrival.length, departure: departure.length };
  }
}
