import { Injectable } from "@nestjs/common";
import { errors, type DayContact, type DayPerson } from "@ampm/core";

import { PrincipalService } from "../../policy/principal.service.js";
import { WeddingRecords } from "./wedding-records.service.js";

/** Who is on a wedding's team is itself something not everyone reads (permission-matrix §5.5). */
export const READ_TEAM = "projects.project_members_staff.read";

/** Where on a request somebody was chosen, and what they have to be able to open. */
export interface ReaderAsked {
  readonly key: string;
  readonly path: string;
}

/** Whom something of a wedding may be given to: those on its team whose role reads it, by name. */
@Injectable()
export class TeamReaders {
  constructor(
    private readonly records: WeddingRecords,
    private readonly principals: PrincipalService,
  ) {}

  /**
   * @example
   * await readers.on(projectId, "vendors.production_items.read"); // [{ id, name: "Zoya Khan" }]
   */
  async on(projectId: string, key: string): Promise<DayPerson[]> {
    return (await this.withPhones(projectId, key)).map(({ id, name }) => ({ id, name }));
  }

  /** The same, with the number to call each of them on. */
  async withPhones(projectId: string, key: string): Promise<DayContact[]> {
    const seats = await this.records.teamsOf([projectId]);
    const ids = seats.map(({ id }) => id);
    const holders = await this.principals.staffHoldingAnywhere(key, ids);
    const reading = new Set(holders.map(({ id }) => id));
    return seats
      .filter(({ id }) => reading.has(id))
      .map(({ id, name, phone }) => ({ id, name, phone }));
  }

  /** Refuses, on its field, somebody who could not open what they are given. */
  async assertOne(projectId: string, { key, path }: ReaderAsked, userId: string): Promise<void> {
    if ((await this.on(projectId, key)).some(({ id }) => id === userId)) return;
    const message = "Choose someone who is on this wedding";
    throw errors.validation([{ path, message }]);
  }
}
