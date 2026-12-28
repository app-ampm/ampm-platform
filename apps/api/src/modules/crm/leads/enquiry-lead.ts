import type { LeadEnquiryRequest } from "@ampm/core";

import { PRIVACY_NOTICE_VERSION } from "./lead-constants.js";
import type { LeadSourceRef, LeadWriteData } from "./leads.repository.js";

/** The lead that a website form makes, whether it asks for a callback or for the demo. */
export function buildEnquiryLead(
  request: LeadEnquiryRequest,
  source: LeadSourceRef,
  duplicateOfLeadId: string | null,
): LeadWriteData {
  return {
    sourceId: source.id,
    status: "new",
    name: request.name,
    email: request.email ?? null,
    phone: request.phone ?? null,
    contactPreference: request.contactPreference ?? null,
    tentativeDateFrom: toDate(request.tentativeDateFrom),
    tentativeDateTo: toDate(request.tentativeDateTo),
    destinationId: request.destinationId ?? null,
    destinationText: request.destinationText ?? null,
    guestEstimate: request.guestEstimate ?? null,
    requirements: request.requirements ?? null,
    consentMarketing: request.consentMarketing,
    consentAt: new Date(),
    consentNoticeVersion: PRIVACY_NOTICE_VERSION,
    requestedDemo: request.requestedDemo ?? false,
    ownerUserId: null,
    duplicateOfLeadId,
    createdBy: null,
  };
}

/** All that the website says back of a form it was sent (AC-01.1). */
export function firstName(name: string): string {
  const [first] = name.trim().split(/\s+/);
  return first ?? name.trim();
}

function toDate(value: string | undefined): Date | null {
  return value ? new Date(value) : null;
}
