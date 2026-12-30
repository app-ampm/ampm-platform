import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";
import type { Scope } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { listReach } from "../../policy/list-reach.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingHotelsRepository, type LockedWedding } from "./wedding-hotels.repository.js";
import {
  WeddingListsRepository,
  type ReportAsk,
  type ReportWeddingRow,
  type WeddingInHand,
  type WeddingOnCalendar,
} from "./wedding-lists.repository.js";
import { WeddingProjectsRepository, type WeddingRow } from "./wedding-projects.repository.js";
import { WeddingTeamRepository, type TeamSeat } from "./wedding-team.repository.js";
import { WeddingVenuesRepository } from "./wedding-venues.repository.js";

const CLOSED = "This wedding is closed";

/** The key by which a wedding itself is read (permission-matrix §5.5). */
const READ_WEDDING = "projects.wedding_projects.read";

/** One of a wedding's hotels, or a venue outside them, by name. */
export interface WeddingPlace {
  readonly id: string;
  readonly name: string;
}

/** How far this person reads weddings, whatever right brought them to the record that names one. */
const weddingReach = (principal: Principal): Scope | null => listReach(principal, READ_WEDDING);

/**
 * The wedding behind a record that belongs to one, for this module and for those that stand on it (functions,
 * and later vendors and budgets): whether the caller reaches it, whether it still takes changes, and where
 * it is held.
 */
@Injectable()
export class WeddingRecords {
  constructor(
    private readonly weddings: WeddingProjectsRepository,
    private readonly lists: WeddingListsRepository,
    private readonly hotels: WeddingHotelsRepository,
    private readonly venues: WeddingVenuesRepository,
    private readonly team: WeddingTeamRepository,
  ) {}

  /** The wedding, or the 404 of one that is not there when it is out of the caller's reach. */
  async require(principal: Principal, access: Access, projectId: string): Promise<WeddingRow> {
    const wedding = await this.weddings.find(principal, access.scope, projectId);
    if (!wedding) throw errors.notFound();
    return wedding;
  }

  /**
   * A wedding a record of another kind names (a task's), read by the caller's own right to weddings: the 404
   * of one that is not there when they have none to it.
   *
   * @example
   * const { projectLeadUserId } = await this.records.readable(principal, request.projectId);
   */
  async readable(principal: Principal, projectId: string): Promise<WeddingRow> {
    const scope = weddingReach(principal);
    const wedding = scope ? await this.weddings.find(principal, scope, projectId) : null;
    if (!wedding) throw errors.notFound();
    return wedding;
  }

  /** The weddings the caller reads that are not over yet, by name, the soonest first. */
  async openOnes(principal: Principal): Promise<WeddingPlace[]> {
    const scope = weddingReach(principal);
    return scope ? this.lists.openNames(principal, scope) : [];
  }

  /** The weddings the caller reads that AMPM is working on now, the soonest first: none that is on hold or closed. */
  async inHand(principal: Principal): Promise<WeddingInHand[]> {
    const scope = weddingReach(principal);
    return scope ? this.lists.inHand(principal, scope) : [];
  }

  /** The weddings the caller reads that have days on a calendar: all but those on hold, whose days nobody keeps. */
  async onCalendar(principal: Principal): Promise<WeddingOnCalendar[]> {
    const scope = weddingReach(principal);
    return scope ? this.lists.onCalendar(principal, scope) : [];
  }

  /**
   * The weddings a report is about, among those its own right reaches: that right brings the names and the days of
   * the weddings with it (§5.16). One asked for by its id and out of that reach is the 404 of one that is not there.
   */
  async forReport(
    principal: Principal,
    access: Access,
    ask: ReportAsk,
    limit: number,
  ): Promise<ReportWeddingRow[]> {
    const rows = await this.lists.reported(principal, access.scope, ask, limit);
    if (ask.projectId !== undefined && rows.length === 0) throw errors.notFound();
    return rows;
  }

  /** AMPM's people on each of these weddings, whoever runs it first. */
  teamsOf(projectIds: readonly string[]): Promise<TeamSeat[]> {
    return this.team.seats(projectIds);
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

  /**
   * The same for a record a wedding takes even when it is over (a family's request for help): the caller
   * decides by what this answers.
   */
  lock(projectId: string, tx: Prisma.TransactionClient): Promise<LockedWedding> {
    return this.hotels.lock(projectId, tx);
  }

  /**
   * Holds it still against `hold` and `lock` alone, beside everybody else who shares it (D-458): for what touches nothing
   * that another sharer writes, as the answer of one household, or an import, which only adds. What two sharers could
   * both write they lock for themselves, afterwards. Whoever shares it never goes on to `hold` or `lock` it in the same
   * transaction: two who did would wait for each other.
   */
  share(projectId: string, tx: Prisma.TransactionClient): Promise<LockedWedding> {
    return this.hotels.share(projectId, tx);
  }

  /** The same for a wedding that has to be open, as `hold` is to `lock`. */
  async shareOpen(projectId: string, tx: Prisma.TransactionClient): Promise<LockedWedding> {
    const wedding = await this.share(projectId, tx);
    if (wedding.status === "closed") throw errors.conflict(CLOSED);
    return wedding;
  }

  /** Those of the family on this wedding who sign in, by name. */
  familyOf(projectId: string): Promise<{ readonly id: string; readonly name: string }[]> {
    return this.team.family(projectId);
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
