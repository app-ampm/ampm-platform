import { Injectable } from "@nestjs/common";
import {
  errors,
  hotelContactCreateRequest,
  type HotelContactCreateRequest,
  type MergeContact,
  type MergeContactWrite,
} from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { contactPhone } from "./hotel-contact-phone.js";
import type { MergeActor } from "./hotel-info-request-merge.hotel-write.js";
import { HotelInfoRequestMergeRepository } from "./hotel-info-request-merge.repository.js";
import { HotelSubresourcesRepository } from "./hotel-subresources.repository.js";

/** A contact staff changed since the review read it: the merge stops, and the reviewer decides again. */
export const CONTACT_MOVED = "A contact changed since the review: reload it and decide again";

/** The fields a write sets: every value the hotel gave (a blank never clears). */
function givenFields(write: MergeContactWrite, phone: string | null | undefined): string[] {
  return [
    ...(write.values.name === null ? [] : ["name"]),
    ...(write.values.roleTitle === null ? [] : ["roleTitle"]),
    ...(phone === null || phone === undefined ? [] : ["phone"]),
    ...(write.values.email === null ? [] : ["email"]),
  ];
}

/** A new contact as the staff route reads one, else a 400 naming each refused field. */
function createRequest(
  write: MergeContactWrite,
  phone: string | null | undefined,
): HotelContactCreateRequest {
  const { name, roleTitle, email } = write.values;
  const result = hotelContactCreateRequest.safeParse({
    name: name ?? email ?? phone ?? "",
    roleTitle,
    phone: phone ?? null,
    email,
    isPrimary: false,
  });
  if (result.success) return result.data;
  throw errors.validation(
    result.error.issues.map((issue) => ({
      path: `contacts.${issue.path.join(".")}`,
      message: issue.message,
    })),
  );
}

/**
 * Writes a merge's contacts (D-198; plan §4.6): adds a contact, or updates one with the hotel's values
 * only while it is as the review saw it (its `updated_at` to the millisecond, else 409). Every contact
 * is written before the primary is moved, since a demotion changes the demoted row: then the new primary
 * demotes the current one (the partial unique index holds one live primary). Each write and each
 * demotion is audited in the merge's transaction with the fields named, never their values.
 */
@Injectable()
export class MergeContactWriter {
  constructor(
    private readonly contacts: HotelSubresourcesRepository,
    private readonly merges: HotelInfoRequestMergeRepository,
    private readonly audit: AuditService,
  ) {}

  /** Writes one contact; its id. */
  async write(
    hotelId: string,
    write: MergeContactWrite,
    seen: MergeContact | null,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const phone = contactPhone(write.values.phone, seen?.phone ?? null);
    const contactId =
      write.decision === "create" || seen === null
        ? (
            await this.contacts.createContact(
              hotelId,
              createRequest(write, phone),
              actor.actorId,
              tx,
            )
          ).id
        : await this.update(hotelId, write, seen, phone, actor, tx);
    await this.audit.record(
      {
        action: write.decision === "create" ? "create" : "update",
        entityType: "hotel_contact",
        entityId: contactId,
        before: write.decision === "create" ? null : { isPrimary: seen?.isPrimary ?? false },
        after: {
          changedFields: givenFields(write, phone),
          isPrimary: seen?.isPrimary ?? false,
          source: actor.reference,
        },
        maskImages: false,
      },
      tx,
    );
    return contactId;
  }

  private async update(
    hotelId: string,
    write: MergeContactWrite,
    seen: MergeContact,
    phone: string | null | undefined,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const { name, roleTitle, email } = write.values;
    const data = {
      ...(name === null ? {} : { name }),
      ...(roleTitle === null ? {} : { roleTitle }),
      ...(phone === null || phone === undefined ? {} : { phone }),
      ...(email === null ? {} : { email }),
      updatedBy: actor.actorId,
    };
    const updatedAt = new Date(seen.updatedAt);
    const written = await this.merges.updateContactIf(
      { id: seen.id, hotelId, updatedAt },
      data,
      tx,
    );
    if (written !== 1) throw errors.conflict(CONTACT_MOVED);
    return seen.id;
  }

  /**
   * Makes a contact the hotel's primary, after every contact is written: the current primary is demoted
   * first, each audited.
   */
  async makePrimary(
    hotelId: string,
    contactId: string,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const primaries = await this.contacts.findLivePrimaries(hotelId, contactId, tx);
    if (primaries.length > 0) {
      await this.contacts.demoteContacts(
        primaries.map((row) => row.id),
        actor.actorId,
        tx,
      );
      for (const row of primaries) await this.auditPrimary(row, false, actor, tx);
    }
    const row = await this.contacts.updateContact(
      contactId,
      { isPrimary: true },
      actor.actorId,
      tx,
    );
    await this.auditPrimary(row, true, actor, tx);
  }

  private async auditPrimary(
    row: { readonly id: string; readonly name: string },
    isPrimary: boolean,
    actor: MergeActor,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record(
      {
        action: "update",
        entityType: "hotel_contact",
        entityId: row.id,
        before: { name: row.name, isPrimary: !isPrimary },
        after: { name: row.name, isPrimary, source: actor.reference },
        maskImages: false,
      },
      tx,
    );
  }
}
