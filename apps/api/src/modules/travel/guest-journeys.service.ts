import { Injectable } from "@nestjs/common";
import {
  hasLeft,
  type RsvpJourney,
  type RsvpKnownJourney,
  type RsvpKnownTravel,
  type TravelDirection,
} from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { EVERY_ANSWER, toPlacedPerson } from "../guests/who-comes.js";
import { JOURNEY } from "./travel-keys.js";
import { TravelRepository, type HomeAt, type JourneyRow } from "./travel.repository.js";
import { journeyAsSent, journeyToStore } from "./travel.view.js";

type Tx = Prisma.TransactionClient;

/** As the household reads it: who is on it by first name, and nothing of what the team noted. */
function toKnown(row: JourneyRow): RsvpKnownJourney {
  const { mode, number, date, time, needsPickup } = journeyAsSent(row);
  const people = row.travellers
    .filter(({ guest }) => !hasLeft(toPlacedPerson(guest, true)))
    .map(({ guest }) => guest.firstName);
  return { mode, number, date, time, needsPickup, people };
}

/**
 * How a household says it travels, from its own page (GR-05, D-387), beside what the team writes down (`Journeys`). The
 * caller has shown that the page is this household's, and holds the wedding still for a write.
 */
@Injectable()
export class GuestJourneys {
  constructor(
    private readonly travel: TravelRepository,
    private readonly audit: AuditService,
  ) {}

  /** The household's journeys that stand and have somebody on them who still comes. */
  async of({ projectId, householdId }: HomeAt, tx?: Tx): Promise<RsvpKnownTravel> {
    const rows = await this.travel.list(projectId, EVERY_ANSWER, householdId, tx);
    const way = (wanted: TravelDirection): RsvpKnownJourney[] =>
      rows
        .filter(({ direction }) => direction === wanted)
        .map(toKnown)
        .filter(({ people }) => people.length > 0);
    return { arrival: way("arrival"), departure: way("departure") };
  }

  /** Writes one way down for these people of the household, none of whom is on another. */
  async tell(
    at: HomeAt,
    direction: TravelDirection,
    { journey, guestIds }: { readonly journey: RsvpJourney; readonly guestIds: readonly string[] },
    tx: Tx,
  ): Promise<void> {
    const { projectId, householdId } = at;
    const whole = { ...journey, from: null, to: null, notes: null };
    const entityId = await this.travel.add(at, direction, journeyToStore(whole), null, tx);
    await this.travel.setPeople({ projectId, journeyId: entityId }, guestIds, null, tx);
    const after = { ...journey, direction, householdId, guestIds };
    await this.audit.record(
      { action: "create", entityType: JOURNEY, entityId, projectId, after },
      tx,
    );
  }
}
