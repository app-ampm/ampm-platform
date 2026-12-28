import type { ContactPreference, ContactProof, LeadStatus } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";

/** A lead with its source and owner joined, as the Sales workspace reads it (every field INTERNAL). */
export interface LeadRow {
  readonly id: string;
  readonly status: LeadStatus;
  readonly name: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly contactPreference: ContactPreference | null;
  readonly tentativeDateFrom: Date | null;
  readonly tentativeDateTo: Date | null;
  readonly destinationId: string | null;
  readonly destinationText: string | null;
  readonly guestEstimate: number | null;
  readonly requirements: string | null;
  readonly source: { sourceKey: string; name: string };
  readonly consentMarketing: boolean;
  readonly consentAt: Date | null;
  readonly consentNoticeVersion: string | null;
  readonly requestedDemo: boolean;
  readonly contactConfirmedAt: Date | null;
  readonly contactConfirmedBy: ContactProof | null;
  readonly ownerUserId: string | null;
  readonly ownerName: string | null;
  readonly convertedAccountId: string | null;
  readonly convertedAt: Date | null;
  readonly closedReason: string | null;
  readonly duplicateOfLeadId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** What a lead is read with to become a `LeadRow`. */
export const LEAD_WITH_JOINS = {
  include: {
    source: { select: { sourceKey: true, name: true } },
    owner: { select: { name: true } },
  },
} as const;

type JoinedLead = Prisma.LeadGetPayload<typeof LEAD_WITH_JOINS>;

/**
 * The database's lead as the CRM works with it.
 *
 * @example
 * const lead = await client.lead.findFirst({ where: { id }, ...LEAD_WITH_JOINS });
 * return lead ? toLeadRow(lead) : null;
 */
export function toLeadRow(lead: JoinedLead): LeadRow {
  return {
    id: lead.id,
    status: lead.status,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    contactPreference: lead.contactPreference,
    tentativeDateFrom: lead.tentativeDateFrom,
    tentativeDateTo: lead.tentativeDateTo,
    destinationId: lead.destinationId,
    destinationText: lead.destinationText,
    guestEstimate: lead.guestEstimate,
    requirements: lead.requirements,
    source: { sourceKey: lead.source.sourceKey, name: lead.source.name },
    consentMarketing: lead.consentMarketing,
    consentAt: lead.consentAt,
    consentNoticeVersion: lead.consentNoticeVersion,
    requestedDemo: lead.requestedDemo,
    contactConfirmedAt: lead.contactConfirmedAt,
    contactConfirmedBy: lead.contactConfirmedBy,
    ownerUserId: lead.ownerUserId,
    ownerName: lead.owner ? lead.owner.name : null,
    convertedAccountId: lead.convertedAccountId,
    convertedAt: lead.convertedAt,
    closedReason: lead.closedReason,
    duplicateOfLeadId: lead.duplicateOfLeadId,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
  };
}
