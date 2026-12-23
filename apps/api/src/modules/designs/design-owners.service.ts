import { Injectable } from "@nestjs/common";
import { errors, type DesignPeople } from "@ampm/core";

import { PrincipalService } from "../../policy/principal.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { DESIGNS } from "./design-keys.js";

/**
 * Who can have a design to work on: those of the wedding's team whose role works on designs, and whoever is asking
 * when theirs does (a Super Admin is on no team).
 */
@Injectable()
export class DesignOwners {
  constructor(
    private readonly records: WeddingRecords,
    private readonly principals: PrincipalService,
  ) {}

  async choices(principal: Principal, projectId: string): Promise<DesignPeople["items"]> {
    const team = (await this.records.teamsOf([projectId])).map(({ id }) => id);
    const asked = [...new Set([...team, staffId(principal)])];
    const able = await this.principals.staffReaching(
      `${DESIGNS}.update`,
      { projectId },
      team,
      asked,
    );
    return able.map(({ id, name }) => ({ id, name }));
  }

  /** Refuses, on its field, somebody who could not work on it. */
  async assertChoice(principal: Principal, projectId: string, ownerUserId: string): Promise<void> {
    const people = await this.choices(principal, projectId);
    if (people.some(({ id }) => id === ownerUserId)) return;
    const message = "Choose someone on this wedding who works on its designs";
    throw errors.validation([{ path: "ownerUserId", message }]);
  }
}
