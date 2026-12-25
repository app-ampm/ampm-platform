import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditAction } from "../../policy/audit.service.js";

interface GuestEvent {
  readonly action: AuditAction;
  readonly entityType:
    | "family_group"
    | "guest"
    | "wedding_guest_settings"
    | "import_job"
    | "rsvp_token"
    | "guest_session"
    | "guest_support_request"
    | "invitation_batch"
    | "invitation_recipient"
    | "guest_call";
  readonly entityId: string;
  readonly projectId: string;
  /** Which fields, how many people, or whose rows: never what was written. */
  readonly after: Readonly<Record<string, unknown>>;
}

/**
 * The history of the guest list (permission-matrix §9). It names the fields that changed and never their values, so
 * no guest's name, number or allergy outlives them there when their data is taken off (Q8, slice 7c).
 */
@Injectable()
export class GuestAudit {
  constructor(private readonly audit: AuditService) {}

  /** Records one event in the transaction that made the change. */
  record(event: GuestEvent, tx: Prisma.TransactionClient): Promise<void> {
    return this.audit.record({ ...event, maskImages: false }, tx);
  }
}
