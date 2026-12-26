import { Injectable } from "@nestjs/common";
import {
  dayOfWeek,
  errors,
  hasLeft,
  journeyWithCity,
  type DriversSheetFile,
  type TravelDirection,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { clockTime, isoDay } from "../../../db/stored-times.js";
import { AuditService } from "../../../policy/audit.service.js";
import type { Principal } from "../../../policy/principal.types.js";
import { fullName } from "../../guests/guest-name.js";
import { GuestSettingsRepository } from "../../guests/guest-settings.repository.js";
import { EVERY_ANSWER, toPlacedPerson } from "../../guests/who-comes.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { CarsRepository } from "./cars.repository.js";
import {
  renderDriversSheet,
  type SheetCar,
  type SheetParty,
  type SheetRide,
} from "./drivers-sheet.js";
import { RidesRepository, type RideRow } from "./rides.repository.js";

type Passenger = RideRow["passengers"][number]["guest"];

/** What somebody is on that way, and when it lands or leaves. */
function journeyOf({ travels }: Passenger, wanted: TravelDirection): string {
  const own = travels.find(({ segment }) => segment.direction === wanted)?.segment;
  if (!own) return "No flight or train known";
  const { fromPlace: from, toPlace: to, travelTime, ...rest } = own;
  const time = travelTime === null ? "no time known" : clockTime(travelTime);
  return `${journeyWithCity({ ...rest, from, to })}, ${time}`;
}

/** Those of a ride who still come, by what they are on. */
function partiesOf({ passengers, direction }: RideRow): SheetParty[] {
  const parties = new Map<string, string[]>();
  for (const { guest } of passengers) {
    if (hasLeft(toPlacedPerson(guest, true))) continue;
    const journey = journeyOf(guest, direction);
    parties.set(journey, [...(parties.get(journey) ?? []), fullName(guest)]);
  }
  return [...parties].map(([journey, names]) => ({ journey, names }));
}

const toSheetRide = (row: RideRow): SheetRide => ({
  direction: row.direction,
  date: isoDay(row.transferDate),
  time: clockTime(row.transferTime),
  minutes: row.durationMinutes,
  notes: row.notes,
  parties: partiesOf(row),
});

/**
 * The sheet the drivers of a wedding get for one day (TW-56, §5.16, D-389). What is on it is the same whoever takes it:
 * a ride with nobody left who comes is not. The file is not kept, since every one is made of the cars as they stand;
 * that it was taken is in the audit log (§9).
 */
@Injectable()
export class DriversSheets {
  constructor(
    private readonly records: WeddingRecords,
    private readonly cars: CarsRepository,
    private readonly rides: RidesRepository,
    private readonly settings: GuestSettingsRepository,
    private readonly audit: AuditService,
  ) {}

  async take(
    principal: Principal,
    access: Access,
    projectId: string,
    date: string,
    now: Date = new Date(),
  ): Promise<DriversSheetFile> {
    const { code, name: wedding } = await this.records.require(principal, access, projectId);
    const cars = await this.outOn(projectId, date);
    const rides = cars.flatMap((car) => car.rides);
    const rideCount = rides.length;
    if (rideCount === 0) throw errors.conflict(`No car goes out on ${dayOfWeek(date)}.`);
    const phone = (await this.settings.find(projectId))?.rsvpPhone ?? null;
    const bytes = await renderDriversSheet({ wedding, date, cars, phone }, now);
    const people = rides.flatMap(({ parties }) => parties.flatMap(({ names }) => names)).length;
    const event = { action: "export", entityType: "wedding_project", entityId: projectId } as const;
    const after = { file: "drivers_sheet", date, rowCount: rideCount, guests: people };
    await this.audit.record({ ...event, projectId, after });
    return {
      fileName: `${code.toLowerCase()}-drivers-${date}.pdf`,
      pdf: bytes.toString("base64"),
      rideCount,
    };
  }

  /** The cars that go out that day, each with its rides in the order of the clock. */
  private async outOn(projectId: string, date: string): Promise<SheetCar[]> {
    const [cars, rows] = await Promise.all([
      this.cars.list(projectId),
      this.rides.list(projectId, EVERY_ANSWER),
    ]);
    return cars.flatMap((car): SheetCar[] => {
      const rides = rows
        .filter(({ vehicleId }) => vehicleId === car.id)
        .map(toSheetRide)
        .filter((ride) => ride.date === date && ride.parties.length > 0);
      const { name, seatCapacity: seats, registrationNumber: registration, driverName } = car;
      return rides.length === 0 ? [] : [{ name, seats, registration, driverName, rides }];
    });
  }
}
