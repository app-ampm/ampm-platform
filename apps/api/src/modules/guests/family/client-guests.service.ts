import { Injectable } from "@nestjs/common";
import {
  errors,
  VEG_DIETS,
  type AttendanceStatus,
  type ClientGuestFunction,
  type ClientGuests,
  type ClientHouseholdDetail,
  type ClientHouseholdPage,
  type ClientHouseholdQuery,
  type ClientHouseholdReply,
  type FunctionHeadcount,
} from "@ampm/core";

import type { Principal } from "../../../policy/principal.types.js";
import { ClientWeddingsService } from "../../projects/client-weddings.service.js";
import { fullName } from "../guest-name.js";
import { GuestSettingsRepository } from "../guest-settings.repository.js";
import { GuestStandings } from "../guest-standings.service.js";
import type { HouseholdRef } from "../households.service.js";
import { ClientGuestsRepository } from "./client-guests.repository.js";

/** What one person said of one function. "Maybe" is a word between AMPM and the guest: they have still to say. */
const REPLY: Readonly<Record<AttendanceStatus, ClientHouseholdReply>> = {
  attending: "coming",
  not_attending: "not_coming",
  tentative: "waiting",
  no_response: "waiting",
};

function toFamilyFunction(fn: FunctionHeadcount): ClientGuestFunction {
  const { id, name, kind, date, startTime, coming, children, diets } = fn;
  const eating = (which: (diet: (typeof diets)[number]["diet"]) => boolean): number =>
    diets.filter(({ diet }) => which(diet)).reduce((sum, { guests }) => sum + guests, 0);
  return {
    ...{ id, name, kind, date, startTime, coming, children },
    veg: eating((diet) => diet !== null && VEG_DIETS.includes(diet)),
    nonVeg: eating((diet) => diet === "non_veg"),
  };
}

/**
 * A wedding's guests for its own family (CP-31 to CP-33, D-377): how many come, and what each household said. They read
 * nothing before AMPM shows it to them, and they change nothing (Q7). A demo prospect reads the sample wedding's numbers
 * and no household (permission-matrix §6). Another family's wedding is the 404 of one that is not there.
 */
@Injectable()
export class ClientGuestsService {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly settings: GuestSettingsRepository,
    private readonly standings: GuestStandings,
    private readonly guests: ClientGuestsRepository,
  ) {}

  async numbers(principal: Principal, projectId: string): Promise<ClientGuests> {
    await this.weddings.requireOwn(principal, projectId);
    if (!(await this.settings.isShownToFamily(projectId))) return { numbers: null };
    const [counted, people] = await Promise.all([
      this.standings.onWedding(projectId),
      this.guests.people(projectId),
    ]);
    return { numbers: { ...people, functions: counted.map(toFamilyFunction) } };
  }

  /** How many have said they come to a function; null until AMPM shows the family who comes, and for one that is off. */
  async comingTo(projectId: string, functionId: string): Promise<number | null> {
    if (!(await this.settings.isShownToFamily(projectId))) return null;
    const counted = await this.standings.onWedding(projectId);
    return counted.find(({ id }) => id === functionId)?.coming ?? null;
  }

  async households(
    principal: Principal,
    projectId: string,
    query: ClientHouseholdQuery,
  ): Promise<ClientHouseholdPage> {
    await this.requireShown(principal, projectId);
    return this.guests.households(projectId, query);
  }

  async household(
    principal: Principal,
    { projectId, householdId }: HouseholdRef,
  ): Promise<ClientHouseholdDetail> {
    await this.requireShown(principal, projectId);
    const household = await this.guests.household(projectId, householdId);
    if (!household) throw errors.notFound();
    const rows = await this.guests.answersOf(projectId, householdId);
    return {
      ...household,
      guests: rows.map(({ id, attendance, ...guest }) => ({
        id,
        name: fullName(guest),
        answers: attendance.map(({ status, weddingFunction }) => ({
          ...weddingFunction,
          reply: REPLY[status],
        })),
      })),
    };
  }

  private async requireShown(principal: Principal, projectId: string): Promise<void> {
    if (principal.type !== "client") throw errors.notFound();
    await this.weddings.requireOwn(principal, projectId);
    if (!(await this.settings.isShownToFamily(projectId))) throw errors.notFound();
  }
}
