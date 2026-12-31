import { Injectable } from "@nestjs/common";
import {
  errors,
  type GuestFunction,
  type GuestInvitesRequest,
  type GuestInvitesResponse,
} from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GuestAudit } from "./guest-audit.service.js";
import { GuestInvitesRepository } from "./guest-invites.repository.js";
import { guestsLeftBy } from "./guest-list.repository.js";
import { placesToChange, type WantedPlaces } from "./guest-places.js";
import { answersFor, answersInReach, ATTENDANCE } from "./guest-reach.js";

type Tx = Prisma.TransactionClient;

const GONE = "One of these guests is no longer on the list. Look at the list again.";
const NOT_A_FUNCTION = "Choose one of the wedding’s functions";
/** A whole wedding of 1,500 with an audit event each takes a few seconds; a busy database gets longer. */
const TIMEOUT_MS = 30_000;

/** A person who was just put on the list, and the functions they are asked to from the start. */
export interface NewcomersPlaces {
  readonly guestId: string;
  readonly functionIds: readonly string[];
}

/**
 * Who is asked to which function (AC-23.3, D-357), in one transaction: it changes for all of them, or for none. Each
 * guest it changes something for has one event in the history. What somebody had answered is kept while they are off a
 * function's list, where nothing shows or counts it, and stands again if they are asked back.
 */
@Injectable()
export class GuestInvites {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly invites: GuestInvitesRepository,
    private readonly audit: GuestAudit,
  ) {}

  /** The functions a form offers; none for whoever may not see who is asked to them. */
  async offered(principal: Principal, projectId: string): Promise<GuestFunction[]> {
    if (answersInReach(principal) === null) return [];
    const rows = await this.invites.functions(projectId);
    return rows.map(({ id, name, functionDate, functionType }) => ({
      id,
      name,
      kind: functionType.typeKey,
      date: functionDate.toISOString().slice(0, 10),
    }));
  }

  async change(
    principal: Principal,
    access: Access,
    projectId: string,
    request: GuestInvitesRequest,
  ): Promise<GuestInvitesResponse> {
    const { guestIds, matching = {}, invite, takeOff } = request;
    await this.records.requireOpen(principal, access, projectId);
    const which = guestIds
      ? { id: { in: guestIds } }
      : guestsLeftBy(matching, answersFor(principal, matching));
    const run = async (tx: Tx): Promise<GuestInvitesResponse> => {
      await this.records.hold(projectId, tx);
      await this.assertStanding(projectId, [...invite, ...takeOff], tx);
      const chosen = await this.invites.chosen(projectId, which, tx);
      if (guestIds && chosen.length !== new Set(guestIds).size) throw errors.notFound(GONE);
      const actorId = staffId(principal);
      const changed = await this.write(projectId, chosen, { invite, takeOff }, actorId, tx);
      return { changed };
    };
    return this.prisma.$transaction(run, { timeout: TIMEOUT_MS });
  }

  /** Refuses (403) asking newcomers to functions, for whoever may add guests and not ask them. */
  assertMayAsk(
    principal: Principal,
    projectId: string,
    people: readonly { functionIds: string[] }[],
  ) {
    if (people.every(({ functionIds }) => functionIds.length === 0)) return;
    if (!can(toPolicyPrincipal(principal), `${ATTENDANCE}.update`, { projectId })) {
      throw errors.forbidden("You cannot ask guests to functions");
    }
  }

  /** Asks people who were just put on the list; their own event says that they were added. */
  async welcome(
    projectId: string,
    people: readonly NewcomersPlaces[],
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    const places = people.flatMap(({ guestId, functionIds }) =>
      [...new Set(functionIds)].map((functionId) => ({ guestId, functionId })),
    );
    if (places.length === 0) return;
    await this.assertStanding(
      projectId,
      places.map(({ functionId }) => functionId),
      tx,
    );
    await this.invites.add(projectId, places, actorId, tx);
  }

  /** Answers how many guests it changed something for. */
  private async write(
    projectId: string,
    guestIds: readonly string[],
    wanted: WantedPlaces,
    actorId: string,
    tx: Tx,
  ): Promise<number> {
    const functionIds = [...wanted.invite, ...wanted.takeOff];
    const places = await this.invites.places(projectId, functionIds, tx);
    const { added, back, off, byGuest } = placesToChange(guestIds, wanted, places);
    await this.invites.add(projectId, added, actorId, tx);
    await this.invites.setInvited(back, true, actorId, tx);
    await this.invites.setInvited(off, false, actorId, tx);
    const events = [...byGuest].map(([entityId, change]) => {
      const after = { ...change, together: byGuest.size };
      return { action: "update", entityType: "guest", entityId, projectId, after } as const;
    });
    await this.audit.recordAll(events, tx);
    return byGuest.size;
  }

  /** Refuses (400) a function of another wedding, or one that was cancelled. */
  private async assertStanding(projectId: string, ids: readonly string[], tx: Tx): Promise<void> {
    const standing = new Set((await this.invites.functions(projectId, tx)).map(({ id }) => id));
    if (ids.some((id) => !standing.has(id))) {
      throw errors.validation([{ path: "invite", message: NOT_A_FUNCTION }]);
    }
  }
}
