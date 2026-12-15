import { Injectable } from "@nestjs/common";
import {
  errors,
  factSheetTitle,
  mergeWrites,
  type HotelMergeVerifyGroup,
  type MergeWrites,
} from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { ConfigService } from "../admin/config/config.service.js";
import { DocumentVersionsService } from "../documents/document-versions.service.js";
import { changeLogRows, type ChangeLogResults } from "./hotel-info-request-merge.change-log.js";
import { MergeContactWriter } from "./hotel-info-request-merge.contact-write.js";
import { MergeHotelWriter, type MergeActor } from "./hotel-info-request-merge.hotel-write.js";
import { MergeRowWriter } from "./hotel-info-request-merge.row-write.js";
import type { LoadedPlan } from "./hotel-info-request-merge-planner.js";
import { HotelInfoRequestMergeRepository } from "./hotel-info-request-merge.repository.js";
import { HotelRatesRepository } from "./hotel-rates.repository.js";
import { verificationNextDueAt } from "./rate-card-verification.js";

/** A document the request no longer holds: the merge stops rather than skip it. */
export const FILE_MOVED = "A file was removed since the review: reload it and decide again";
const NO_NEW_HOTEL = "The new hotel needs a name, an existing destination and a free web address";

/** What a merge wrote, for its summary and its notices. */
export interface MergeApplied {
  readonly hotelId: string;
  readonly isNewHotel: boolean;
  readonly writes: MergeWrites;
  readonly verified: readonly HotelMergeVerifyGroup[];
  /** Photos adopted and shown to clients. */
  readonly photosShown: number;
}

/**
 * Applies a planned merge inside its transaction (D-198, D-200; plan §4.6 Apply 2 to 7): the hotel
 * created as a draft or its decided columns written, the contacts, the rooms and venues, the adopted
 * documents re-owned onto the hotel (the fact sheet titled with its month) and the adopted photos with
 * their purpose, row and rights, a `hotel_form` verification for each group ticked, dated to the
 * submission, then the change log. The caller has locked the request and the hotel, re-planned, and
 * checked the plan hash, the seen tokens and every permission key the writes need.
 */
@Injectable()
export class HotelInfoRequestMergeWriter {
  constructor(
    private readonly hotels: MergeHotelWriter,
    private readonly contacts: MergeContactWriter,
    private readonly rows: MergeRowWriter,
    private readonly documents: DocumentVersionsService,
    private readonly rates: HotelRatesRepository,
    private readonly merges: HotelInfoRequestMergeRepository,
    private readonly config: ConfigService,
  ) {}

  async apply(
    loaded: LoadedPlan,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<MergeApplied> {
    const writes = mergeWrites(loaded.plan.items, loaded.input);
    const hotelId = await this.writeHotel(loaded, writes, actor, tx);
    const contactIds = await this.writeContacts(hotelId, loaded, writes, actor, tx);
    const rowIds = await this.rows.writeRows(hotelId, writes.rows, actor, tx);
    const documentIds = await this.writeFiles(hotelId, loaded, writes, actor, tx);
    const photosShown = await this.rows.adoptPhotos(hotelId, writes.photos, rowIds, actor, tx);
    await this.markFiles(writes, actor, tx);
    const verifications = await this.verify(hotelId, loaded, actor, tx);
    const results: ChangeLogResults = { contactIds, documentIds, rowIds, verifications };
    const context = {
      requestId: actor.requestId,
      revision: loaded.input.revision,
      hotelId,
      appliedBy: actor.actorId,
      overrideReason: loaded.input.draft.overrideReason ?? null,
    };
    await this.merges.addChanges(changeLogRows(context, writes, results), tx);
    return {
      hotelId,
      isNewHotel: loaded.hotel === null,
      writes,
      verified: verifications.map((entry) => entry.group),
      photosShown,
    };
  }

  /** Marks the request's documents and photos adopted or declined. */
  private async markFiles(
    writes: MergeWrites,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const files = [...writes.files, ...writes.photos];
    await this.merges.markFiles(
      actor.requestId,
      {
        adopted: files.filter((file) => file.isAdopted).map((file) => file.fileId),
        declined: files.filter((file) => !file.isAdopted).map((file) => file.fileId),
      },
      new Date(),
      tx,
    );
  }

  private async writeHotel(
    loaded: LoadedPlan,
    writes: MergeWrites,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    if (loaded.hotel !== null) {
      await this.hotels.update(loaded.hotel, writes.hotel, actor, tx);
      return loaded.hotel.id;
    }
    const { destinationId, name, slug } = loaded.newHotel ?? {
      destinationId: null,
      name: null,
      slug: null,
    };
    if (destinationId === null || name === null || slug === null)
      throw errors.conflict(NO_NEW_HOTEL);
    return this.hotels.create({ destinationId, name, slug }, writes.hotel, actor, tx);
  }

  /** Every contact written, then the one made primary: a demotion changes the demoted row. */
  private async writeContacts(
    hotelId: string,
    loaded: LoadedPlan,
    writes: MergeWrites,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<Map<string, string>> {
    const ids = new Map<string, string>();
    for (const write of writes.contacts) {
      const seen = loaded.input.contacts.find((contact) => contact.id === write.contactId) ?? null;
      ids.set(write.itemKey, await this.contacts.write(hotelId, write, seen, actor, tx));
    }
    const primary = writes.contacts.find((write) => write.makePrimary);
    const primaryId = primary === undefined ? undefined : ids.get(primary.itemKey);
    if (primaryId !== undefined) await this.contacts.makePrimary(hotelId, primaryId, actor, tx);
    return ids;
  }

  private async writeFiles(
    hotelId: string,
    loaded: LoadedPlan,
    writes: MergeWrites,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<Map<string, string>> {
    const documentIds = new Map<string, string>();
    const from = { ownerType: "hotel_info_request", ownerId: actor.requestId };
    const to = { ownerType: "hotel", ownerId: hotelId };
    const asOf = loaded.input.answers.fact_sheet_media.answers.factSheetAsOf;
    for (const file of writes.files.filter((entry) => entry.isAdopted)) {
      const documentId =
        loaded.input.files.find((entry) => entry.id === file.fileId)?.documentId ?? null;
      const title = file.slot === "fact_sheet" ? factSheetTitle(asOf) : null;
      const moved =
        documentId !== null &&
        (await this.documents.reassignOwner(documentId, { from, to, title }, actor.actorId, tx));
      if (!moved || documentId === null) throw errors.conflict(FILE_MOVED);
      documentIds.set(file.fileId, documentId);
    }
    return documentIds;
  }

  /** A `hotel_form` verification for each group ticked, dated to the submission; then the hotel's date. */
  private async verify(
    hotelId: string,
    loaded: LoadedPlan,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<{ group: HotelMergeVerifyGroup; id: string }[]> {
    const groups = loaded.input.draft.verify;
    if (groups.length === 0) return [];
    const { maxAgeDays } = await this.config.get("hotel.verification_policy");
    const verifiedAt = loaded.submittedAt;
    const created: { group: HotelMergeVerifyGroup; id: string }[] = [];
    for (const group of groups) {
      const data = {
        fieldGroup: group,
        source: "hotel_form" as const,
        verifiedAt,
        nextDueAt: verificationNextDueAt(verifiedAt, maxAgeDays),
        notes: null,
        requestId: actor.requestId,
      };
      created.push({
        group,
        id: (await this.rates.createVerification(hotelId, data, actor.actorId, tx)).id,
      });
    }
    await this.rates.recomputeLastVerifiedAt(hotelId, tx);
    return created;
  }
}
