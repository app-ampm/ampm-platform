import { Injectable } from "@nestjs/common";
import { errors, type GuestSettings, type GuestSettingsRequest } from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay } from "../../db/stored-times.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GuestAudit } from "./guest-audit.service.js";
import { GuestSettingsRepository } from "./guest-settings.repository.js";

/** A wedding nobody has set: no last day, nobody to ring, and nothing asked beside the answer. */
const UNSET: GuestSettings = {
  replyBy: null,
  rsvpPhone: null,
  rsvpHours: null,
  asksTravel: false,
  asksRooms: false,
  isShownToFamily: false,
};

/** How one wedding asks its guests (D-354). Later parts of the guest list add what they need to it. */
@Injectable()
export class GuestSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly settings: GuestSettingsRepository,
    private readonly audit: GuestAudit,
  ) {}

  async get(principal: Principal, access: Access, projectId: string): Promise<GuestSettings> {
    await this.records.require(principal, access, projectId);
    return (await this.settings.find(projectId)) ?? UNSET;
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
      if (!isChanged(changes)) return stored;
      if (changes.after.replyBy && changes.after.replyBy > isoDay(dateFrom)) {
        const message = "Choose a day before the wedding starts";
        throw errors.validation([{ path: "replyBy", message }]);
      }
      const entityId = await this.settings.write(projectId, next, staffId(principal), tx);
      const after = { changedFields: Object.keys(changes.after) };
      const of = { entityType: "wedding_guest_settings", entityId, projectId } as const;
      await this.audit.record({ action: "update", ...of, after }, tx);
      return next;
    });
  }
}
