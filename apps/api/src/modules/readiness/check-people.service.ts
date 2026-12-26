import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import { PrincipalService } from "../../policy/principal.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { CHECKS } from "./readiness-keys.js";

interface Person {
  readonly id: string;
  readonly name: string;
}

/** Whom a check of a wedding may be given to: those on its team whose role reads the checks, by name. */
@Injectable()
export class CheckPeople {
  constructor(
    private readonly records: WeddingRecords,
    private readonly principals: PrincipalService,
  ) {}

  async on(projectId: string): Promise<Person[]> {
    const seats = await this.records.teamsOf([projectId]);
    const ids = seats.map(({ id }) => id);
    const reading = new Set(
      (await this.principals.staffHoldingAnywhere(`${CHECKS}.read`, ids)).map(({ id }) => id),
    );
    return seats.filter(({ id }) => reading.has(id)).map(({ id, name }) => ({ id, name }));
  }

  /** Refuses, on its field, somebody who could not open the check. */
  async assertOne(projectId: string, userId: string): Promise<void> {
    if ((await this.on(projectId)).some(({ id }) => id === userId)) return;
    const message = "Choose someone who is on this wedding";
    throw errors.validation([{ path: "owner", message }]);
  }
}
