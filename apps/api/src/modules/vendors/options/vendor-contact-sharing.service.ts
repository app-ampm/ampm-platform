import { Injectable } from "@nestjs/common";
import {
  errors,
  isVendorGoingAhead,
  type VendorContact,
  type VendorContactSharingRequest,
  type VendorOptionItem,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { VendorPrivate } from "../vendor-private.service.js";
import { OptionWrites } from "./option-writes.service.js";
import { VendorOptionsReads, type OptionAt } from "./vendor-options-reads.service.js";
import { VendorOptionsRepository, type VendorOptionRow } from "./vendor-options.repository.js";

const NOBODY_TO_RING =
  "There is no phone or email to share. Add one on the vendor’s own page first";
const NOT_THEIRS = "The family can ring them once it has chosen them";

/** Somebody a family can reach: a name alone is no use to them. */
const canBeRung = ({ phone, email }: VendorContact): boolean => phone !== null || email !== null;

/**
 * Whether a family sees whom to ring at a vendor it chose (Q4, D-335). Contacts are AMPM's own; those who keep them,
 * the Vendor Coordinator and the Super Admin, may share one with one family, and take it back. The family always
 * reads the contact as it is now, never a copy.
 */
@Injectable()
export class VendorContactSharing {
  constructor(
    private readonly writes: OptionWrites,
    private readonly options: VendorOptionsRepository,
    private readonly reads: VendorOptionsReads,
    private readonly parts: VendorPrivate,
    private readonly audit: AuditService,
  ) {}

  async set(
    principal: Principal,
    access: Access,
    at: OptionAt,
    { isShared }: VendorContactSharingRequest,
  ): Promise<VendorOptionItem> {
    await this.writes.on(principal, access, at, async ({ option, projectId, tx }) => {
      if (option.shareContact === isShared) return;
      if (isShared) await this.assertShareable(option);
      await this.options.update(option.id, { shareContact: isShared }, staffId(principal), tx);
      await this.audit.record(
        {
          action: isShared ? "share" : "update",
          entityType: "vendor_assignment",
          entityId: option.id,
          projectId,
          before: { shareContact: option.shareContact },
          after: { shareContact: isShared },
        },
        tx,
      );
    });
    return this.reads.one(principal, at);
  }

  /** Whom to ring at those of these whose contact the family may see, by option. */
  async shared(rows: readonly VendorOptionRow[]): Promise<ReadonlyMap<string, VendorContact>> {
    const sharing = rows.filter(({ shareContact }) => shareContact);
    const contacts = await Promise.all(
      sharing.map(async ({ id, vendorId }) => [id, await this.parts.contact(vendorId)] as const),
    );
    return new Map(contacts.filter(([, contact]) => canBeRung(contact)));
  }

  private async assertShareable({ status, vendorId }: VendorOptionRow): Promise<void> {
    if (!isVendorGoingAhead(status) && status !== "completed") throw errors.conflict(NOT_THEIRS);
    if (!canBeRung(await this.parts.contact(vendorId))) throw errors.conflict(NOBODY_TO_RING);
  }
}
