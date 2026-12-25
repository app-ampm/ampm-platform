import { Injectable } from "@nestjs/common";
import {
  backAt,
  errors,
  ridesMeet,
  seatsNeeded,
  type RideRequest,
  type WeddingCars,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { clockTime, isoDay } from "../../../db/stored-times.js";
import { AuditService } from "../../../policy/audit.service.js";
import type { Principal } from "../../../policy/principal.types.js";
import { RIDE } from "../travel-keys.js";
import { CarsWrite, type CarsChange } from "./cars-write.js";
import { CarsRepository, type CarRow } from "./cars.repository.js";
import {
  journeyThatWay,
  RidesRepository,
  type RiderRow,
  type RideRow,
} from "./rides.repository.js";

/** Which ride of which wedding. */
export interface RideAt {
  readonly projectId: string;
  readonly rideId: string;
}

const GONE = "One of these guests is no longer on the list. Look at it again.";

const whenOf = (row: RideRow) => ({
  date: isoDay(row.transferDate),
  time: clockTime(row.transferTime),
  minutes: row.durationMinutes,
});

/**
 * The rides of a wedding's cars (TW-56, D-388). A car is out on one at a time and takes no more than its seats. A guest is
 * met once and taken home once: whoever is put on a ride leaves the one they were on that way, and one that nobody is
 * on any more is called off. Saving a ride plans it for its people's journeys as they are now, which settles what was
 * flagged of them.
 */
@Injectable()
export class Rides {
  constructor(
    private readonly write: CarsWrite,
    private readonly cars: CarsRepository,
    private readonly rides: RidesRepository,
    private readonly audit: AuditService,
  ) {}

  add(
    principal: Principal,
    access: Access,
    projectId: string,
    ride: RideRequest,
  ): Promise<WeddingCars> {
    return this.write.run(principal, access, projectId, async (change) => {
      const others = await this.rides.list(projectId, null, change.tx);
      const people = await this.fitting(ride, others, change);
      await this.leave(ride, others, change);
      const rideId = await this.rides.add(projectId, ride, change.actorId, change.tx);
      await this.seat(rideId, { ride, people }, change);
      await this.record({ action: "create", entityId: rideId, after: asRecorded(ride) }, change);
    });
  }

  update(
    principal: Principal,
    access: Access,
    { projectId, rideId }: RideAt,
    ride: RideRequest,
  ): Promise<WeddingCars> {
    return this.write.run(principal, access, projectId, async (change) => {
      const { row, others } = await this.open({ projectId, rideId }, change);
      const people = await this.fitting(ride, others, change);
      await this.leave(ride, others, change);
      await this.rides.update(rideId, ride, change.actorId, change.tx);
      await this.seat(rideId, { ride, people }, change);
      const images = { before: asRecorded(asSent(row)), after: asRecorded(ride) };
      await this.record({ action: "update", entityId: rideId, ...images }, change);
    });
  }

  /** Calls one off: its people then have no car that way. */
  remove(principal: Principal, access: Access, at: RideAt): Promise<WeddingCars> {
    return this.write.run(principal, access, at.projectId, async (change) => {
      const { row } = await this.open(at, change);
      await this.callOff(row, change);
    });
  }

  private async open(
    { projectId, rideId }: RideAt,
    { tx }: CarsChange,
  ): Promise<{ readonly row: RideRow; readonly others: readonly RideRow[] }> {
    const rides = await this.rides.list(projectId, null, tx);
    const row = rides.find(({ id }) => id === rideId);
    if (!row) throw errors.notFound();
    return { row, others: rides.filter((ride) => ride !== row) };
  }

  /** Its people, once its car is one of the wedding's, not out on another ride then, and has a seat for each of them. */
  private async fitting(
    ride: RideRequest,
    others: readonly RideRow[],
    { projectId, tx }: CarsChange,
  ): Promise<RiderRow[]> {
    const car = (await this.cars.list(projectId, tx)).find(({ id }) => id === ride.carId);
    if (!car) throw errors.notFound();
    // One that all its people leave for this ride is called off, so it is not in the way.
    const inTheWay = others.find(
      (other) =>
        other.vehicleId === car.id &&
        ridesMeet(whenOf(other), ride) &&
        staying(other, ride).length > 0,
    );
    if (inTheWay) throw errors.conflict(outAlready(car, inTheWay));
    const people = await this.rides.riders(projectId, ride.guestIds, tx);
    if (people.length < ride.guestIds.length) throw errors.conflict(GONE);
    const seats = seatsNeeded(people);
    if (seats > car.seatCapacity) {
      throw errors.conflict(`${car.name} takes ${car.seatCapacity}, and these are ${seats}.`);
    }
    return people;
  }

  /** Puts its people in it, each for their journey as it is now. */
  private async seat(
    rideId: string,
    { ride, people }: { readonly ride: RideRequest; readonly people: readonly RiderRow[] },
    { projectId, actorId, tx }: CarsChange,
  ): Promise<void> {
    const boarding = people.map((guest) => ({
      guestId: guest.id,
      ...journeyThatWay(guest, ride.direction),
    }));
    await this.rides.setPeople({ projectId, rideId }, boarding, actorId, tx);
  }

  /** Takes them out of the cars they are in that way. */
  private async leave(
    ride: RideRequest,
    others: readonly RideRow[],
    change: CarsChange,
  ): Promise<void> {
    for (const row of others.filter(({ direction }) => direction === ride.direction)) {
      const guestIds = staying(row, ride);
      const left = idsOn(row).filter((id) => ride.guestIds.includes(id));
      if (left.length === 0) continue;
      if (guestIds.length === 0) {
        await this.callOff(row, change);
        continue;
      }
      await this.rides.takeOff(row.id, left, change.tx);
      const images = { before: { guestIds: idsOn(row) }, after: { guestIds } };
      await this.record({ action: "update", entityId: row.id, ...images }, change);
    }
  }

  private async callOff(row: RideRow, change: CarsChange): Promise<void> {
    await this.rides.remove(row.id, change.actorId, change.tx);
    const before = asRecorded(asSent(row));
    await this.record({ action: "delete", entityId: row.id, before }, change);
  }

  /** The history of a ride names its people by id, and of a note only that there is one. */
  private record(
    event: {
      readonly action: "create" | "update" | "delete";
      readonly entityId: string;
      readonly before?: object;
      readonly after?: object;
    },
    { projectId, tx }: CarsChange,
  ): Promise<void> {
    return this.audit.record({ entityType: RIDE, projectId, ...event }, tx);
  }
}

const idsOn = (row: RideRow): string[] => row.passengers.map(({ guest }) => guest.id);

/** Who stays on a ride once those of another that goes the same way have left it. */
function staying(row: RideRow, { direction, guestIds }: RideRequest): string[] {
  if (row.direction !== direction) return idsOn(row);
  return row.passengers
    .filter(({ guest }) => guest.deletedAt === null && !guestIds.includes(guest.id))
    .map(({ guest }) => guest.id);
}

function outAlready({ name }: CarRow, row: RideRow): string {
  const { time } = whenOf(row);
  return `${name} is out from ${time} to ${backAt(whenOf(row)).time} then.`;
}

const asSent = (row: RideRow): RideRequest => ({
  carId: row.vehicleId,
  direction: row.direction,
  ...whenOf(row),
  notes: row.notes,
  guestIds: idsOn(row),
});

const asRecorded = ({ notes, ...ride }: RideRequest) => ({ ...ride, hasNotes: notes !== null });
