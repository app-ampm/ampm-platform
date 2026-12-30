import { Injectable } from "@nestjs/common";
import {
  errors,
  formatDay,
  indiaDay,
  type DepartureRequest,
  type LeavingHome,
  type LeavingRoom,
  type WeddingDepartures,
} from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { GUESTS } from "../../guests/guest-reach.js";
import { EVERY_ANSWER } from "../../guests/who-comes.js";
import { whomToRing } from "../../guests/whom-to-ring.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { RoomingRepository, type RoomRow } from "../../rooms/board/rooming.repository.js";
import { ROOMING } from "../../rooms/room-keys.js";
import { byRoomNumber, toTheirRoom } from "../their-rooms.js";
import { DEPARTURE } from "../travel-keys.js";
import { TravelRepository } from "../travel.repository.js";
import { DeparturesRepository, type RingableHome } from "./departures.repository.js";
import { leavingParties, type KnownLeaving, type LeavingParty } from "./leaving-homes.js";

const GONE = "One of them is no longer on the guest list. Look at the list again.";

/** What this reader may see beside who leaves; each follows its own right. */
interface Beside {
  readonly rooms: ((party: LeavingParty) => LeavingRoom[]) | null;
  readonly homes: readonly RingableHome[] | null;
}

/**
 * The days a wedding's guests go home (TW-55, D-424): who has left, by what the team said or by their room, and who is
 * still here. What was said is stored; the rest is worked out at each read.
 */
@Injectable()
export class Departures {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly travel: TravelRepository,
    private readonly rooms: RoomingRepository,
    private readonly departures: DeparturesRepository,
    private readonly audit: AuditService,
  ) {}

  async read(principal: Principal, access: Access, projectId: string): Promise<WeddingDepartures> {
    const { dateFrom } = await this.records.require(principal, access, projectId);
    const known = await this.known(projectId);
    const parties = leavingParties(known, indiaDay(new Date()));
    const beside = await this.beside(principal, projectId, parties);
    return {
      from: firstDay(isoDay(dateFrom), known.rooms),
      homes: parties.map((party) => toHome(party, beside)),
    };
  }

  /** Whom the page shows as still here: what keeps a wedding from closing (AC-15.1). */
  async stillHere(
    projectId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<readonly { readonly id: string; readonly name: string }[]> {
    const parties = leavingParties(await this.known(projectId, tx), indiaDay(new Date()));
    return parties
      .flatMap(({ people }) => people)
      .filter(({ standing }) => standing === "here")
      .map(({ guestId, name }) => ({ id: guestId, name }));
  }

  /** Says that guests have left or never came, or takes that back; all of them or none. Said twice, the first stands. */
  async say(
    principal: Principal,
    access: Access,
    projectId: string,
    { guestIds: sent, outcome }: DepartureRequest,
  ): Promise<WeddingDepartures> {
    await this.records.requireOpen(principal, access, projectId);
    const [by, at, guestIds] = [staffId(principal), new Date(), [...new Set(sent)]];
    await this.prisma.$transaction(async (tx) => {
      const { dateFrom } = await this.records.hold(projectId, tx);
      const known = await this.rooms.guests(projectId, guestIds, tx);
      if (known.length !== guestIds.length) throw errors.conflict(GONE);
      const theirs = await this.rooms.roomsOf(projectId, guestIds, undefined, tx);
      const from = firstDay(isoDay(dateFrom), theirs);
      if (outcome !== null && indiaDay(at) < from) {
        throw errors.conflict(`Nobody can have left before ${formatDay(from)}`);
      }
      const said = await this.departures.said(projectId, guestIds, tx);
      const was = new Map(said.map((row) => [row.guestId, row.outcome]));
      const changed = guestIds.filter((id) => (was.get(id) ?? null) !== outcome);
      if (changed.length === 0) return;
      await this.departures.remove(projectId, changed, by, tx);
      if (outcome !== null) await this.departures.add(projectId, changed, { outcome, by, at }, tx);
      const before = changed.map((guestId) => ({ guestId, outcome: was.get(guestId) ?? null }));
      const images = { before: { guests: before }, after: { outcome, guestIds: changed } };
      const event = { entityType: DEPARTURE, entityId: projectId, projectId } as const;
      await this.audit.record({ action: "update", ...event, ...images }, tx);
    });
    return this.read(principal, access, projectId);
  }

  private async known(projectId: string, tx?: Prisma.TransactionClient): Promise<KnownLeaving> {
    const [rooms, journeys, said] = await Promise.all([
      this.rooms.list(projectId, EVERY_ANSWER, undefined, tx),
      this.travel.list(projectId, EVERY_ANSWER, undefined, tx),
      this.departures.said(projectId, undefined, tx),
    ]);
    const home = journeys.filter(({ direction }) => direction === "departure");
    return { rooms, journeys: home, said };
  }

  private async beside(
    principal: Principal,
    projectId: string,
    parties: readonly LeavingParty[],
  ): Promise<Beside> {
    const ids = [...new Set(parties.map(({ household }) => household.id))];
    const mayRead = (kind: string) =>
      can(toPolicyPrincipal(principal), `${kind}.read`, { projectId });
    const [homes, hotels] = await Promise.all([
      mayRead(GUESTS) ? this.departures.homes(projectId, ids) : null,
      mayRead(ROOMING) ? this.records.hotelsOf(projectId) : null,
    ]);
    const rooms =
      hotels &&
      ((party: LeavingParty) =>
        party.rooms.map((row) => toLeavingRoom(row, hotels)).sort(byRoomNumber));
    return { homes, rooms };
  }
}

/** From which day on somebody can have left: the wedding's first, or that of a room given before it. */
const firstDay = (dateFrom: string, rooms: readonly Pick<RoomRow, "checkInDate">[]): string =>
  rooms.reduce((first, { checkInDate }) => {
    const day = isoDay(checkInDate);
    return day < first ? day : first;
  }, dateFrom);

const toLeavingRoom = (
  row: RoomRow,
  hotels: readonly { readonly id: string; readonly name: string }[],
): LeavingRoom => ({
  ...toTheirRoom(row, hotels),
  keyBackAt: row.checkedOutAt?.toISOString() ?? null,
});

/** One of those who leave, if they have a number; else their household's own contact. */
function ringOf(party: LeavingParty, homes: readonly RingableHome[]): LeavingHome["ring"] {
  const guests = homes.find(({ id }) => id === party.household.id)?.guests ?? [];
  const own = guests.filter(({ id }) => party.people.some(({ guestId }) => guestId === id));
  const [first, home] = [whomToRing(own), whomToRing(guests)];
  const { to, phone } = first.phone === null ? home : first;
  return to !== null && phone !== null ? { name: to, phone } : null;
}

const toHome = (party: LeavingParty, { rooms, homes }: Beside): LeavingHome => {
  const { household, date, journeyId, people } = party;
  const beside = { ring: homes && ringOf(party, homes), rooms: rooms && rooms(party) };
  return { household, date, journeyId, people: [...people], ...beside };
};
