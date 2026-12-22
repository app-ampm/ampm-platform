import { Injectable } from "@nestjs/common";
import { errors, type ClientWeddingDetail, type ClientWeddingList } from "@ampm/core";

import { entitlementGate } from "../../policy/entitlement-gate.js";
import type { Principal } from "../../policy/principal.types.js";
import { weddingAccess } from "../../policy/wedding-state.js";
import {
  familyPeople,
  toClientWeddingDetail,
  toClientWeddingView,
  type ClientWeddingParts,
} from "./client-weddings.view.js";
import { SAMPLE_TEAM } from "./sample-team.js";
import { WeddingFamilyRepository } from "./wedding-family.repository.js";
import { WeddingHotelsRepository } from "./wedding-hotels.repository.js";
import { WeddingProjectsRepository, type ClientWeddingRow } from "./wedding-projects.repository.js";
import { WeddingTeamRepository } from "./wedding-team.repository.js";
import { WeddingVenuesRepository } from "./wedding-venues.repository.js";

const SAMPLE_PEOPLE = { family: [], team: SAMPLE_TEAM } as const;

/**
 * A family's own weddings (D-307): those they represent and may still read, where each stands, and what AMPM
 * left them while one is on hold; and one of them in full (CP-21, D-315). Gated on the wedding workspace, so
 * anyone else gets the 404 of a page that is not there. A demo prospect reads the sample wedding through the
 * same methods, and no family's contacts, which are not theirs even as a sample (§6, D-316).
 */
@Injectable()
export class ClientWeddingsService {
  constructor(
    private readonly weddings: WeddingProjectsRepository,
    private readonly hotels: WeddingHotelsRepository,
    private readonly venues: WeddingVenuesRepository,
    private readonly family: WeddingFamilyRepository,
    private readonly team: WeddingTeamRepository,
  ) {}

  async list(principal: Principal, now: Date = new Date()): Promise<ClientWeddingList> {
    const rows = await this.readable(principal, now);
    return { items: rows.map(toClientWeddingView) };
  }

  async get(principal: Principal, projectId: string): Promise<ClientWeddingDetail> {
    const { userId } = entitlementGate(principal, "wedding_workspace", false);
    const wedding = await this.own(principal, projectId);
    const [hotels, venues, people] = await Promise.all([
      this.hotels.list(projectId),
      this.venues.list(projectId),
      principal.type === "demo" ? SAMPLE_PEOPLE : this.peopleOn(projectId, userId),
    ]);
    return toClientWeddingDetail({ wedding, hotels, venues, ...people });
  }

  private async peopleOn(
    projectId: string,
    readerId: string,
  ): Promise<Pick<ClientWeddingParts, "family" | "team">> {
    const [representatives, contacts, team] = await Promise.all([
      this.family.list(projectId),
      this.family.contacts(projectId),
      this.team.members(projectId),
    ]);
    return { family: familyPeople(representatives, contacts, readerId), team };
  }

  /** Refuses (404) a wedding that is not the caller's, or that they may no longer read. */
  async requireOwn(principal: Principal, projectId: string): Promise<void> {
    await this.own(principal, projectId);
  }

  private async own(principal: Principal, projectId: string): Promise<ClientWeddingRow> {
    const rows = await this.readable(principal, new Date());
    const wedding = rows.find(({ id }) => id === projectId);
    if (!wedding) throw errors.notFound();
    return wedding;
  }

  private async readable(principal: Principal, now: Date): Promise<ClientWeddingRow[]> {
    entitlementGate(principal, "wedding_workspace", false);
    const rows = await this.weddings.forClient(principal);
    return rows.filter((row) => weddingAccess(row, now) !== "archived");
  }
}
