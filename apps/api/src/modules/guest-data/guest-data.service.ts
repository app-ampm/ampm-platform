import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  GUEST_DATA_FOUND_MAX,
  type ErasedGuest,
  type EraseGuestRequest,
  type FoundGuests,
  type GuestDataFile,
} from "@ampm/core";

import { erased } from "../../common/erased.js";
import type { GuestErasure, GuestRecord } from "../../common/guest-record.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { GuestAudit } from "../guests/guest-audit.service.js";
import { fullName } from "../guests/guest-name.js";
import { guestsInScope } from "../guests/guest-reach.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GuestDataRepository, type FoundRow } from "./guest-data.repository.js";
import { afterErasing, toFoundGuest } from "./guest-data.view.js";
import { GUEST_RECORDS } from "./guest-records.js";
import { renderHeldSheet } from "./held-sheet.js";

export interface GuestRef {
  readonly projectId: string;
  readonly guestId: string;
}

/** Those a grant reaches, whom the team took off the list among them: AMPM holds those too. */
function heldInScope(principal: Principal, { scope }: Access): Prisma.GuestWhereInput {
  const { deletedAt: _onList, ...reached } = guestsInScope(principal, scope);
  return reached;
}

/** Who goes, and their household with them when nobody else of it is held. */
function erasureOf(row: FoundRow, by: string): GuestErasure {
  const { householdAfter } = afterErasing(row);
  const householdId = row.household.id;
  const numbers = [row.phone, row.whatsappNumber].flatMap((number) => number ?? []);
  return {
    projectId: row.project.id,
    people: [{ guestId: row.id, householdId, name: fullName(row), numbers }],
    emptied: householdAfter === "erased" ? [householdId] : [],
    by,
    at: new Date(),
  };
}

/**
 * What a guest may ask of AMPM (AC-27.2, D-394), for the Super Admin who answers them: who they are, on any wedding; a
 * file of everything that is held of them; and to be erased. Erasing asks every module that holds something of a guest
 * to take it off (`GuestRecord`), in one transaction: all of it goes or none. The numbers of the functions stay, and a
 * wedding that is over is no obstacle. The history keeps who asked and what became of the household, and no name.
 */
@Injectable()
export class GuestData {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: GuestDataRepository,
    private readonly weddings: WeddingRecords,
    private readonly audit: GuestAudit,
    @Inject(GUEST_RECORDS) private readonly records: readonly GuestRecord[],
  ) {}

  async search(principal: Principal, access: Access, words: string): Promise<FoundGuests> {
    const within = heldInScope(principal, access);
    const rows = await this.repo.search(within, words, GUEST_DATA_FOUND_MAX + 1);
    return {
      items: rows.slice(0, GUEST_DATA_FOUND_MAX).map(toFoundGuest),
      isMore: rows.length > GUEST_DATA_FOUND_MAX,
    };
  }

  async take(
    principal: Principal,
    access: Access,
    ref: GuestRef,
    now: Date = new Date(),
  ): Promise<GuestDataFile> {
    const row = await this.repo.find(heldInScope(principal, access), ref);
    if (!row) throw errors.notFound();
    const of = { ...ref, householdId: row.household.id };
    const held = await Promise.all(this.records.map((record) => record.held(of)));
    const sheet = { guest: fullName(row), wedding: row.project.name, held };
    const bytes = await renderHeldSheet(sheet, now);
    const rowCount = held.flatMap(({ parts }) => parts.flatMap(({ facts }) => facts)).length;
    await this.prisma.$transaction((tx) =>
      this.audit.record(
        { ...eventOf(ref), action: "export", after: { file: "guest_data", rowCount } },
        tx,
      ),
    );
    return { fileName: "what-ampm-holds.pdf", pdf: bytes.toString("base64") };
  }

  erase(
    principal: Principal,
    access: Access,
    ref: GuestRef,
    { askedBy }: EraseGuestRequest,
  ): Promise<ErasedGuest> {
    return this.prisma.$transaction(async (tx) => {
      // Held still first, so that whoever is found is as they are when they go.
      await this.weddings.lock(ref.projectId, tx);
      const row = await this.repo.find(heldInScope(principal, access), ref, tx);
      if (!row) throw errors.notFound();
      const { householdAfter: household } = afterErasing(row);
      const after = { ...erased(new Date()), askedBy, household };
      await this.audit.record({ ...eventOf(ref), action: "delete", after }, tx);
      const erasure = erasureOf(row, staffId(principal));
      for (const record of this.records) await record.erase(erasure, tx);
      return { guestId: ref.guestId, household };
    });
  }
}

const eventOf = ({ projectId, guestId }: GuestRef) =>
  ({ entityType: "guest", entityId: guestId, projectId }) as const;
