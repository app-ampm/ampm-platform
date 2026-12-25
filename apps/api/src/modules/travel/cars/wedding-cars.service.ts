import { Injectable } from "@nestjs/common";
import type { WeddingCars } from "@ampm/core";
import { decide } from "@ampm/policy";

import type { Access } from "../../../common/request-context.js";
import { toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { answersInReach } from "../../guests/guest-reach.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { CARS } from "../travel-keys.js";
import { CarsRepository } from "./cars.repository.js";
import { toCar, toRide } from "./cars.view.js";
import { RidesRepository } from "./rides.repository.js";

/** Reads a wedding's cars and who rides in them (TW-56, D-388). What a changed journey does to a seat is worked out each time. */
@Injectable()
export class WeddingCarsService {
  constructor(
    private readonly records: WeddingRecords,
    private readonly cars: CarsRepository,
    private readonly rides: RidesRepository,
  ) {}

  async read(principal: Principal, access: Access, projectId: string): Promise<WeddingCars> {
    await this.records.require(principal, access, projectId);
    return this.all(principal, projectId);
  }

  /** The caller has shown that this person reaches the wedding. */
  async all(principal: Principal, projectId: string): Promise<WeddingCars> {
    const answers = answersInReach(principal);
    const [cars, rides] = await Promise.all([
      this.cars.list(projectId),
      this.rides.list(projectId, answers),
    ]);
    const { allowed: ringsDrivers } = decide(toPolicyPrincipal(principal), `${CARS}.update`, {
      projectId,
    });
    const reader = { readsAnswers: answers !== null, ringsDrivers };
    return {
      cars: cars.map((row) => toCar(row, reader)),
      rides: rides.map((row) => toRide(row, reader)),
    };
  }
}
