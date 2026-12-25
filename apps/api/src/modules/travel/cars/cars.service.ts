import { Injectable } from "@nestjs/common";
import { errors, seatsNeeded, shortDayOfWeek, type CarRequest, type WeddingCars } from "@ampm/core";

import { changesOf, isChanged } from "../../../common/changes.js";
import type { Access } from "../../../common/request-context.js";
import { isoDay } from "../../../db/stored-times.js";
import { AuditService } from "../../../policy/audit.service.js";
import type { Principal } from "../../../policy/principal.types.js";
import { CAR } from "../travel-keys.js";
import { CarsWrite, type CarsChange } from "./cars-write.js";
import { CarsRepository, type CarRow } from "./cars.repository.js";
import { RidesRepository } from "./rides.repository.js";

/** Which car of which wedding. */
export interface CarAt {
  readonly projectId: string;
  readonly carId: string;
}

const plain = (name: string): string => name.replace(/\s+/g, " ").toLowerCase();

/** The cars of a wedding, as the hospitality team writes them down (TW-56, D-388). */
@Injectable()
export class Cars {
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
    car: CarRequest,
  ): Promise<WeddingCars> {
    return this.write.run(principal, access, projectId, async (change) => {
      assertNewName(await this.cars.list(projectId, change.tx), car.name);
      const entityId = await this.cars.add(projectId, car, change.actorId, change.tx);
      await this.record({ action: "create", entityId, after: asRecorded(car) }, change);
    });
  }

  update(
    principal: Principal,
    access: Access,
    { projectId, carId }: CarAt,
    car: CarRequest,
  ): Promise<WeddingCars> {
    return this.write.run(principal, access, projectId, async (change) => {
      const { row, others } = await this.open({ projectId, carId }, change);
      const before = asSent(row);
      if (!isChanged(changesOf<CarRequest>(before, car))) return;
      assertNewName(others, car.name);
      if (car.seats < row.seatCapacity) await this.assertRoomFor(row, car.seats, change);
      await this.cars.update(carId, car, change.actorId, change.tx);
      const images = { before: asRecorded(before), after: asRecorded(car) };
      await this.record({ action: "update", entityId: carId, ...images }, change);
    });
  }

  /** Takes a car off the wedding, once it has nowhere left to go. */
  remove(principal: Principal, access: Access, at: CarAt): Promise<WeddingCars> {
    return this.write.run(principal, access, at.projectId, async (change) => {
      const { row } = await this.open(at, change);
      const rides = await this.rides.list(at.projectId, null, change.tx);
      if (rides.some(({ vehicleId }) => vehicleId === row.id)) {
        throw errors.conflict(`${row.name} still has rides. Give them to another car first.`);
      }
      await this.cars.remove(row.id, change.actorId, change.tx);
      const before = asRecorded(asSent(row));
      await this.record({ action: "delete", entityId: row.id, before }, change);
    });
  }

  private async open(
    { projectId, carId }: CarAt,
    { tx }: CarsChange,
  ): Promise<{ readonly row: CarRow; readonly others: readonly CarRow[] }> {
    const cars = await this.cars.list(projectId, tx);
    const row = cars.find(({ id }) => id === carId);
    if (!row) throw errors.notFound();
    return { row, others: cars.filter((car) => car !== row) };
  }

  /** A smaller car has to take everybody who rides in it already. */
  private async assertRoomFor(row: CarRow, seats: number, change: CarsChange): Promise<void> {
    const rides = await this.rides.list(change.projectId, null, change.tx);
    for (const ride of rides.filter(({ vehicleId }) => vehicleId === row.id)) {
      const people = seatsNeeded(ride.passengers.map(({ guest }) => guest));
      if (people <= seats) continue;
      const day = shortDayOfWeek(isoDay(ride.transferDate));
      throw errors.conflict(`${row.name} has ${people} people in it on ${day}.`);
    }
  }

  private record(
    event: {
      readonly action: "create" | "update" | "delete";
      readonly entityId: string;
      readonly before?: object;
      readonly after?: object;
    },
    { projectId, tx }: CarsChange,
  ): Promise<void> {
    return this.audit.record({ entityType: CAR, projectId, ...event }, tx);
  }
}

function assertNewName(cars: readonly CarRow[], name: string): void {
  if (cars.some((car) => plain(car.name) === plain(name))) {
    throw errors.conflict(`There is a ${name} already. Give this one another name.`);
  }
}

const asSent = (row: CarRow): CarRequest => ({
  name: row.name,
  seats: row.seatCapacity,
  registration: row.registrationNumber,
  driverName: row.driverName,
  driverPhone: row.driverPhone,
});

/** The history keeps of a driver's number (RESTRICTED-CONTACT) only that there is one. */
const asRecorded = ({ driverPhone, ...car }: CarRequest) => ({
  ...car,
  hasDriverPhone: driverPhone !== null,
});
