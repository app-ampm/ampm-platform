import { Inject, Injectable } from "@nestjs/common";
import { errors, IDENTITY_ERRORS, type GuestSettings, type GuestSettingsRequest } from "@ampm/core";
import { canGiveIdentity } from "@ampm/policy";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay } from "../../db/stored-times.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { RESTRICTED_STORE, type StorageAdapter } from "../../storage/storage.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GuestAudit } from "./guest-audit.service.js";
import { GuestSettingsRepository, type StoredGuestSettings } from "./guest-settings.repository.js";

/** A wedding nobody has set: no last day, nobody to ring, and nothing asked beside the answer. */
const UNSET: StoredGuestSettings = {
  replyBy: null,
  rsvpPhone: null,
  rsvpHours: null,
  asksTravel: false,
  asksRooms: false,
  asksIdentity: false,
  isShownToFamily: false,
};

/**
 * How one wedding asks its guests (D-354). Later parts of the guest list add what they need to it. Asking for an
 * identity document is the Super Admin's to turn on, and only where AMPM has a store for them (D-392); anyone who
 * writes the rest may turn it off.
 */
@Injectable()
export class GuestSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly settings: GuestSettingsRepository,
    private readonly audit: GuestAudit,
    @Inject(RESTRICTED_STORE) private readonly identityStore: StorageAdapter | null,
  ) {}

  async get(principal: Principal, access: Access, projectId: string): Promise<GuestSettings> {
    await this.records.require(principal, access, projectId);
    return this.view((await this.settings.find(projectId)) ?? UNSET);
  }

  /** Writes all of it. The last day to answer is no later than the wedding's first. */
  async write(
    principal: Principal,
    access: Access,
    projectId: string,
    next: GuestSettingsRequest,
  ): Promise<GuestSettings> {
    await this.records.requireOpen(principal, access, projectId);
    return this.prisma.$transaction(async (tx) => {
      const { dateFrom } = await this.records.hold(projectId, tx);
      const stored = (await this.settings.find(projectId, tx)) ?? UNSET;
      const changes = changesOf<GuestSettingsRequest>(stored, next);
      if (!isChanged(changes)) return this.view(stored);
      if (changes.after.asksIdentity) this.requireIdentity(principal);
      if (changes.after.replyBy && changes.after.replyBy > isoDay(dateFrom)) {
        const message = "Choose a day before the wedding starts";
        throw errors.validation([{ path: "replyBy", message }]);
      }
      const entityId = await this.settings.write(projectId, next, staffId(principal), tx);
      const after = { changedFields: Object.keys(changes.after) };
      const of = { entityType: "wedding_guest_settings", entityId, projectId } as const;
      await this.audit.record({ action: "update", ...of, after }, tx);
      return this.view(next);
    });
  }

  private view(stored: StoredGuestSettings): GuestSettings {
    return { ...stored, canAskIdentity: this.identityStore !== null };
  }

  /** Whether a wedding may begin to ask for identity documents, by this person's word. */
  private requireIdentity(principal: Principal): void {
    if (!canGiveIdentity(toPolicyPrincipal(principal))) {
      throw errors.forbidden("Only the Super Admin can ask guests for an identity document");
    }
    if (!this.identityStore) throw errors.conflict(IDENTITY_ERRORS.noStore);
  }
}
