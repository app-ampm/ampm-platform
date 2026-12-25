import { Injectable } from "@nestjs/common";
import {
  errors,
  type GuestNeedsRequest,
  type GuestNeedsWords,
  type GuestNotesRequest,
  type HouseholdNeeds,
  type HouseholdNotes,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GuestAudit } from "./guest-audit.service.js";
import { GuestPrivateRepository } from "./guest-private.repository.js";
import type { GuestRef } from "./household-guests.service.js";
import type { HouseholdRef } from "./households.service.js";

type Tx = Prisma.TransactionClient;

const CHANGED = "This changed since you opened it. Open it again to see what it says now.";

/** One write of a private part: whose it is, what is stored now, and how the new one is kept. */
interface PrivateWrite<T extends object> {
  readonly entityType: "family_group" | "guest";
  readonly entityId: string;
  readonly projectId: string;
  readonly next: T;
  readonly read: (tx: Tx) => Promise<T | null>;
  readonly keep: (actorId: string, tx: Tx) => Promise<void>;
}

/**
 * What a guest needs, and what the team notes of a household and its people (AC-10.7, D-354): each read and written
 * by the holders of its own right. The history names the field, never what it says.
 */
@Injectable()
export class GuestPrivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly parts: GuestPrivateRepository,
    private readonly audit: GuestAudit,
  ) {}

  async needs(principal: Principal, access: Access, ref: HouseholdRef): Promise<HouseholdNeeds> {
    await this.records.require(principal, access, ref.projectId);
    return { guests: found(await this.parts.needs(ref.projectId, ref.householdId)) };
  }

  async notes(principal: Principal, access: Access, ref: HouseholdRef): Promise<HouseholdNotes> {
    await this.records.require(principal, access, ref.projectId);
    return found(await this.parts.notes(ref.projectId, ref.householdId));
  }

  writeNeeds(
    principal: Principal,
    access: Access,
    { projectId, guestId }: GuestRef,
    { was, ...next }: GuestNeedsRequest,
  ): Promise<GuestNeedsWords> {
    return this.write(principal, access, {
      entityType: "guest",
      entityId: guestId,
      projectId,
      next,
      read: async (tx) => {
        const kept = await this.parts.needsOf(projectId, guestId, tx);
        if (kept && isChanged(changesOf<object>(was, kept))) throw errors.conflict(CHANGED);
        return kept;
      },
      keep: (actorId, tx) => this.parts.updateGuest(guestId, next, actorId, tx),
    });
  }

  writeGuestNote(
    principal: Principal,
    access: Access,
    { projectId, guestId }: GuestRef,
    next: GuestNotesRequest,
  ): Promise<GuestNotesRequest> {
    return this.write(principal, access, {
      entityType: "guest",
      entityId: guestId,
      projectId,
      next,
      read: (tx) => this.parts.guestNote(projectId, guestId, tx),
      keep: (actorId, tx) => this.parts.updateGuest(guestId, next, actorId, tx),
    });
  }

  writeHouseholdNote(
    principal: Principal,
    access: Access,
    { projectId, householdId }: HouseholdRef,
    next: GuestNotesRequest,
  ): Promise<GuestNotesRequest> {
    return this.write(principal, access, {
      entityType: "family_group",
      entityId: householdId,
      projectId,
      next,
      read: (tx) => this.parts.householdNote(projectId, householdId, tx),
      keep: (actorId, tx) => this.parts.updateHousehold(householdId, next, actorId, tx),
    });
  }

  private async write<T extends object>(
    principal: Principal,
    access: Access,
    { next, read, keep, ...of }: PrivateWrite<T>,
  ): Promise<T> {
    await this.records.requireOpen(principal, access, of.projectId);
    return this.prisma.$transaction(async (tx) => {
      await this.records.hold(of.projectId, tx);
      const changes = changesOf<object>(found(await read(tx)), next);
      if (!isChanged(changes)) return next;
      await keep(staffId(principal), tx);
      const after = { changedFields: Object.keys(changes.after) };
      await this.audit.record({ action: "update", ...of, after }, tx);
      return next;
    });
  }
}

function found<T>(part: T | null): T {
  if (part === null) throw errors.notFound();
  return part;
}
