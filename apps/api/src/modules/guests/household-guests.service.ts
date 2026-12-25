import { Injectable } from "@nestjs/common";
import {
  CHILD_AGE_REFUSAL,
  errors,
  HOUSEHOLD_GUESTS_MAX,
  isAgeOfBand,
  type GuestCreateRequest,
  type GuestUpdateRequest,
  type Household,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GuestAudit } from "./guest-audit.service.js";
import { GuestInvites } from "./guest-invites.service.js";
import {
  HouseholdGuestsRepository,
  type EditedGuest,
  type GuestData,
} from "./household-guests.repository.js";
import { HouseholdsRepository } from "./households.repository.js";
import { Households, type HouseholdRef } from "./households.service.js";

/** A guest by their wedding: one named under another wedding is not there. */
export interface GuestRef {
  readonly projectId: string;
  readonly guestId: string;
}

type Tx = Prisma.TransactionClient;

/**
 * The people of a household, one by one (TW-51, D-354). A household always has someone, and one of them is its main
 * contact: that one is taken off only once somebody else is, or with the household. Each write answers with the
 * household as it then stands.
 */
@Injectable()
export class HouseholdGuests {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly households: Households,
    private readonly groups: HouseholdsRepository,
    private readonly guests: HouseholdGuestsRepository,
    private readonly invites: GuestInvites,
    private readonly audit: GuestAudit,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    ref: HouseholdRef,
    guest: GuestCreateRequest,
  ): Promise<Household> {
    const { projectId, householdId } = ref;
    this.invites.assertMayAsk(principal, projectId, [guest]);
    await this.write(principal, access, projectId, async (tx) => {
      if (!(await this.groups.edited(projectId, householdId, tx))) throw errors.notFound();
      if ((await this.guests.count(householdId, tx)) >= HOUSEHOLD_GUESTS_MAX) {
        throw errors.conflict(`A household has at most ${HOUSEHOLD_GUESTS_MAX} people`);
      }
      const actorId = staffId(principal);
      const entityId = await this.guests.add(projectId, householdId, guest, actorId, tx);
      const { functionIds } = guest;
      await this.invites.welcome(projectId, [{ guestId: entityId, functionIds }], actorId, tx);
      const of = { entityType: "guest", entityId, projectId } as const;
      await this.audit.record({ action: "create", ...of, after: { householdId } }, tx);
    });
    return this.households.read(principal, ref);
  }

  async update(
    principal: Principal,
    access: Access,
    { projectId, guestId }: GuestRef,
    { isPrimary, ...request }: GuestUpdateRequest,
  ): Promise<Household> {
    const householdId = await this.write(principal, access, projectId, async (tx) => {
      const stored = await this.require(projectId, guestId, tx);
      const changes = patchOf(stored, request);
      const takesOver = isPrimary === true && !stored.isGroupPrimary;
      const changedFields = [...Object.keys(changes), ...(takesOver ? ["isPrimary"] : [])];
      if (changedFields.length === 0) return stored.familyGroupId;
      const actorId = staffId(principal);
      await this.guests.update(guestId, changes, actorId, tx);
      if (takesOver) await this.guests.makePrimary(stored, actorId, tx);
      const of = { entityType: "guest", entityId: guestId, projectId } as const;
      await this.audit.record({ action: "update", ...of, after: { changedFields } }, tx);
      return stored.familyGroupId;
    });
    return this.households.read(principal, { projectId, householdId });
  }

  async remove(
    principal: Principal,
    access: Access,
    { projectId, guestId }: GuestRef,
  ): Promise<Household> {
    const householdId = await this.write(principal, access, projectId, async (tx) => {
      const { familyGroupId, isGroupPrimary } = await this.require(projectId, guestId, tx);
      if (isGroupPrimary) {
        throw errors.conflict(
          (await this.guests.count(familyGroupId, tx)) > 1
            ? "This is the main contact. Choose another one first."
            : "This is the only one in the household. Take the household off instead.",
        );
      }
      await this.guests.remove(guestId, staffId(principal), tx);
      const of = { entityType: "guest", entityId: guestId, projectId } as const;
      await this.audit.record({ action: "delete", ...of, after: { familyGroupId } }, tx);
      return familyGroupId;
    });
    return this.households.read(principal, { projectId, householdId });
  }

  private async require(projectId: string, guestId: string, tx: Tx): Promise<EditedGuest> {
    const stored = await this.guests.edited(projectId, guestId, tx);
    if (!stored) throw errors.notFound();
    return stored;
  }

  /** Runs a change of a wedding the caller reaches, which is held open until it is written. */
  private async write<T>(
    principal: Principal,
    access: Access,
    projectId: string,
    change: (tx: Tx) => Promise<T>,
  ): Promise<T> {
    await this.records.requireOpen(principal, access, projectId);
    return this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      return change(tx);
    });
  }
}

/** What an edit writes of a guest. One who is no longer a child loses the age they had. */
function patchOf(
  stored: EditedGuest,
  request: Omit<GuestUpdateRequest, "isPrimary">,
): Partial<GuestData> {
  const { id: _id, familyGroupId: _group, isGroupPrimary: _primary, ...fields } = stored;
  const changes = changesOf<Omit<GuestUpdateRequest, "isPrimary">>(fields, request);
  if (!isChanged(changes)) return {};
  const ageBand = request.ageBand ?? stored.ageBand;
  if (!isAgeOfBand(ageBand, request.age ?? null)) {
    throw errors.validation([{ path: "age", message: CHILD_AGE_REFUSAL }]);
  }
  const { after } = changes;
  return ageBand !== "child" && stored.age !== null ? { ...after, age: null } : after;
}
