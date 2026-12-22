import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingHotelsRepository, type LockedWedding } from "./wedding-hotels.repository.js";
import { WeddingProjectsRepository, type WeddingRow } from "./wedding-projects.repository.js";
import { WeddingVenuesRepository } from "./wedding-venues.repository.js";

const CLOSED = "This wedding is closed";

/** One of a wedding's hotels, or a venue outside them, by name. */
export interface WeddingPlace {
  readonly id: string;
  readonly name: string;
}

/**
 * The wedding behind a record that belongs to one, for this module and for those that stand on it (functions,
 * and later vendors and budgets): whether the caller reaches it, whether it still takes changes, and where
 * it is held.
 */
@Injectable()
export class WeddingRecords {
  constructor(
    private readonly weddings: WeddingProjectsRepository,
    private readonly hotels: WeddingHotelsRepository,
    private readonly venues: WeddingVenuesRepository,
  ) {}

  /** The wedding, or the 404 of one that is not there when it is out of the caller's reach. */
  async require(principal: Principal, access: Access, projectId: string): Promise<WeddingRow> {
    const wedding = await this.weddings.find(principal, access.scope, projectId);
    if (!wedding) throw errors.notFound();
    return wedding;
  }

  /** Refuses a change to a wedding out of the caller's reach (404), or to one that is closed (409). */
  async requireOpen(principal: Principal, access: Access, projectId: string): Promise<void> {
    const { status } = await this.require(principal, access, projectId);
    if (status === "closed") throw errors.conflict(CLOSED);
  }

  /**
   * Holds an open wedding still until the transaction ends, so two changes of what hangs on it (a function's
   * venue, the hotel that venue is in) follow one another, and answers it as it then stands.
   */
  async hold(projectId: string, tx: Prisma.TransactionClient): Promise<LockedWedding> {
    const wedding = await this.hotels.lock(projectId, tx);
    if (wedding.status === "closed") throw errors.conflict(CLOSED);
    return wedding;
  }

  /** The wedding's hotels, by name. */
  async hotelsOf(projectId: string): Promise<WeddingPlace[]> {
    return (await this.hotels.list(projectId)).map(({ hotel: { id, name } }) => ({ id, name }));
  }

  /** The wedding's venues outside its hotels, by name, and how many people each holds. */
  async venuesOf(
    projectId: string,
  ): Promise<(WeddingPlace & { readonly capacity: number | null })[]> {
    const rows = await this.venues.list(projectId);
    return rows.map(({ id, name, capacity }) => ({ id, name, capacity }));
  }

  async hasHotel(projectId: string, hotelId: string, tx: Prisma.TransactionClient) {
    return (await this.hotels.find(projectId, { hotelId }, tx)) !== null;
  }

  async hasVenue(projectId: string, id: string, tx: Prisma.TransactionClient) {
    return (await this.venues.find(projectId, id, tx)) !== null;
  }
}
