import { Injectable } from "@nestjs/common";
import {
  errors,
  type ErrorDetail,
  type Household,
  type HouseholdCreateRequest,
  type HouseholdOptions,
  type HouseholdRemovedResponse,
  type HouseholdUpdateRequest,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GuestAudit } from "./guest-audit.service.js";
import { GuestInvites } from "./guest-invites.service.js";
import { answersInReach } from "./guest-reach.js";
import { toHousehold } from "./guests.view.js";
import { HouseholdsRepository } from "./households.repository.js";

/** The yes to WhatsApp as it is kept: the moment it was written down, or nothing. */
const optIn = (takesWhatsapp: boolean) => ({
  whatsappOptInAt: takesWhatsapp ? new Date() : null,
});

/** A household by its wedding: one named under another wedding is not there. */
export interface HouseholdRef {
  readonly projectId: string;
  readonly householdId: string;
}

/**
 * The households a wedding invites (TW-51, D-354). Every write holds the wedding first, so none lands on one that is
 * being closed, and is in the history in the same transaction.
 */
@Injectable()
export class Households {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly households: HouseholdsRepository,
    private readonly config: ConfigService,
    private readonly invites: GuestInvites,
    private readonly audit: GuestAudit,
  ) {}

  /** What the household's form offers on this wedding. */
  async options(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<HouseholdOptions> {
    await this.records.require(principal, access, projectId);
    const [{ options }, invitedBy, functions] = await Promise.all([
      this.config.get("guests.tiers"),
      this.households.contacts(projectId),
      this.invites.offered(principal, projectId),
    ]);
    return { tiers: options, invitedBy, functions };
  }

  async get(principal: Principal, access: Access, ref: HouseholdRef): Promise<Household> {
    await this.records.require(principal, access, ref.projectId);
    return this.read(principal, ref);
  }

  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    { guests, takesWhatsapp, ...household }: HouseholdCreateRequest,
  ): Promise<Household> {
    await this.records.requireOpen(principal, access, projectId);
    this.invites.assertMayAsk(principal, projectId, guests);
    await this.assertOffered(projectId, household);
    const householdId = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const actorId = staffId(principal);
      const data = { ...household, ...optIn(takesWhatsapp) };
      const made = await this.households.create(projectId, data, guests, actorId, tx);
      const { id: entityId, guestIds } = made;
      const places = guestIds.map((guestId, at) => ({
        guestId,
        functionIds: guests[at]?.functionIds ?? [],
      }));
      await this.invites.welcome(projectId, places, actorId, tx);
      const event = { action: "create", entityType: "family_group", entityId, projectId } as const;
      await this.audit.record({ ...event, after: { guestIds } }, tx);
      return entityId;
    });
    return this.read(principal, { projectId, householdId });
  }

  async update(
    principal: Principal,
    access: Access,
    ref: HouseholdRef,
    request: HouseholdUpdateRequest,
  ): Promise<Household> {
    const { projectId, householdId } = ref;
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const stored = await this.households.edited(projectId, householdId, tx);
      if (!stored) throw errors.notFound();
      const { whatsappOptInAt, ...fields } = stored;
      const now = { ...fields, takesWhatsapp: whatsappOptInAt !== null };
      const changes = changesOf<HouseholdUpdateRequest>(now, request);
      if (!isChanged(changes)) return;
      await this.assertOffered(projectId, changes.after);
      const { takesWhatsapp, ...patch } = changes.after;
      const data = { ...patch, ...(takesWhatsapp === undefined ? {} : optIn(takesWhatsapp)) };
      await this.households.update(householdId, data, staffId(principal), tx);
      const after = { changedFields: Object.keys(changes.after) };
      const of = { entityType: "family_group", entityId: householdId, projectId } as const;
      await this.audit.record({ action: "update", ...of, after }, tx);
    });
    return this.read(principal, ref);
  }

  /** Takes a household off the list with everyone in it. */
  async remove(
    principal: Principal,
    access: Access,
    { projectId, householdId: id }: HouseholdRef,
  ): Promise<HouseholdRemovedResponse> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if (!(await this.households.edited(projectId, id, tx))) throw errors.notFound();
      const guestIds = await this.households.remove(id, staffId(principal), tx);
      const of = { entityType: "family_group", entityId: id, projectId } as const;
      await this.audit.record({ action: "delete", ...of, after: { guestIds } }, tx);
    });
    return { id, removed: true };
  }

  /** The household as this person reads it, once they are known to reach its wedding. */
  async read(principal: Principal, { projectId, householdId }: HouseholdRef): Promise<Household> {
    const answers = answersInReach(principal);
    const row = await this.households.find(projectId, householdId, answers);
    if (!row) throw errors.notFound();
    return toHousehold(row, answers !== null);
  }

  /** Refuses (400) a group AMPM does not have, or somebody who is not one of the wedding's own client. */
  private async assertOffered(
    projectId: string,
    { tier, invitedByContactId }: HouseholdUpdateRequest,
  ): Promise<void> {
    const faults: ErrorDetail[] = [];
    if (tier && !(await this.config.get("guests.tiers")).options.includes(tier)) {
      faults.push({ path: "tier", message: "Choose one of the groups" });
    }
    if (invitedByContactId) {
      const contacts = await this.households.contacts(projectId);
      if (!contacts.some(({ id }) => id === invitedByContactId)) {
        faults.push({ path: "invitedByContactId", message: "Choose one of the family" });
      }
    }
    if (faults.length > 0) throw errors.validation(faults);
  }
}
