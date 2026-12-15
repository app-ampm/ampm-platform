import { Injectable } from "@nestjs/common";
import { errors, hotelUpdateRequest, type HotelUpdateRequest } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import type { MergeHotelRow } from "./hotel-info-request-merge.repository.js";
import { HotelProfileChecker, NEW_HOTEL } from "./hotel-profile-check.js";
import { toStringList } from "./hotel-string-lists.js";
import {
  HOTEL_PROFILE_KEYS,
  toHotelWriteData,
  toImportPatch,
  type HotelProfileKey,
} from "./hotel-write.js";
import { HotelsAdminRepository } from "./hotels-admin.repository.js";

/** Who writes, and the request a merge's audit names as its source. */
export interface MergeActor {
  readonly actorId: string;
  readonly requestId: string;
  readonly reference: string;
}

/** A new hotel: where it goes, its name and its web address. */
export interface NewHotelTarget {
  readonly destinationId: string;
  readonly name: string;
  readonly slug: string;
}

const isProfileKey = (key: string): key is HotelProfileKey =>
  HOTEL_PROFILE_KEYS.some((profileKey) => profileKey === key);

/** The merge's column values read as a staff update reads them, else a 400 naming each refused field. */
function parsed(values: Readonly<Record<string, unknown>>): HotelUpdateRequest {
  const result = hotelUpdateRequest.safeParse(values);
  if (result.success) return result.data;
  throw errors.validation(
    result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
  );
}

/**
 * Writes a merge's hotel columns (D-198; plan §4.6 Apply 2): a new hotel created as a draft with the
 * fields decided, or an existing hotel's changed columns only. Both pass the staff update's schema and
 * the profile rules (a postal code fits the country, the cuisines are allowed), and both are audited in
 * the merge's transaction with the names of the fields written, never their values, and the request's
 * reference as the source.
 */
@Injectable()
export class MergeHotelWriter {
  constructor(
    private readonly hotels: HotelsAdminRepository,
    private readonly profiles: HotelProfileChecker,
    private readonly audit: AuditService,
  ) {}

  /** Creates the new hotel as a draft; its id. */
  async create(
    target: NewHotelTarget,
    values: Readonly<Record<string, unknown>>,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const fields = parsed({ ...values, name: target.name });
    const checked = await this.profiles.check(
      fields,
      () => this.countryOf(target.destinationId),
      NEW_HOTEL,
    );
    const data = toHotelWriteData(
      { ...checked, name: target.name },
      target.destinationId,
      target.slug,
    );
    const hotelId = await this.hotels.createHotel(data, actor.actorId, tx);
    await this.audit.record(
      {
        action: "create",
        entityType: "hotel",
        entityId: hotelId,
        before: null,
        after: {
          name: target.name,
          status: data.status,
          changedFields: Object.keys(values),
          source: actor.reference,
        },
        maskImages: false,
      },
      tx,
    );
    return hotelId;
  }

  /** Writes an existing hotel's changed columns; nothing when there are none. */
  async update(
    hotel: MergeHotelRow,
    values: Readonly<Record<string, unknown>>,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const keys = Object.keys(values).filter(isProfileKey);
    if (keys.length === 0) return;
    const stored = {
      cuisines: toStringList(hotel.fields["cuisines"] ?? null),
      keptPostalCode: null,
    };
    const checked = await this.profiles.check(
      parsed(values),
      () => this.countryOf(hotel.destinationId),
      stored,
    );
    await this.hotels.updateHotel(
      hotel.id,
      toImportPatch(checked, new Set(keys)),
      actor.actorId,
      tx,
    );
    await this.auditUpdate(hotel, checked.name, keys, actor, tx);
  }

  private async auditUpdate(
    hotel: MergeHotelRow,
    newName: string | undefined,
    keys: readonly string[],
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const name = typeof hotel.fields["name"] === "string" ? hotel.fields["name"] : null;
    await this.audit.record(
      {
        action: "update",
        entityType: "hotel",
        entityId: hotel.id,
        before: { name, status: hotel.status },
        after: {
          name: newName ?? name,
          status: hotel.status,
          changedFields: keys,
          source: actor.reference,
        },
        maskImages: false,
      },
      tx,
    );
  }

  private async countryOf(destinationId: string): Promise<string | null> {
    return (await this.hotels.findDestinationById(destinationId))?.country ?? null;
  }
}
