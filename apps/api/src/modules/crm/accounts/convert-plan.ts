import { coupleTitle, type LeadConvertRequest, type LeadStatus } from "@ampm/core";

import type { LeadsRepository } from "../leads/leads.repository.js";
import { DEFAULT_CONTACT_RELATION } from "./account-constants.js";
import type { Invitee } from "./account-invite.service.js";
import type { AccountContactWriteData, AccountWriteData } from "./accounts.repository.js";

/*
 * Convert's plan (TW-11, AC-01.8): what the request and the lead decide before the transaction opens,
 * and the rows a fresh conversion writes from it. A carried-over demo (D-208) writes the same details
 * onto the demo's own rows instead (DemoCarryOverService).
 */

/** The couple a convert names, each a name or null (an empty box is no name). */
export interface ConvertCouple {
  readonly brideName: string | null;
  readonly brideFatherName: string | null;
  readonly groomName: string | null;
  readonly groomFatherName: string | null;
}

export interface ConvertPlan extends ConvertCouple {
  readonly leadId: string;
  readonly previousStatus: LeadStatus;
  readonly accountName: string;
  readonly coupleNames: string | null;
  readonly preferredLocations: string | null;
  readonly contact: {
    readonly name: string;
    readonly relation: string;
    readonly email: string;
    readonly phone: string | null;
    readonly isDecisionMaker: boolean;
  };
  readonly actorId: string;
}

export function inviteeOf(plan: ConvertPlan): Invitee {
  const { name, email, phone } = plan.contact;
  return { name, email, phone, actorId: plan.actorId };
}

export function toAccountData(plan: ConvertPlan, userId: string): AccountWriteData {
  return {
    name: plan.accountName,
    coupleNames: plan.coupleNames,
    brideName: plan.brideName,
    brideFatherName: plan.brideFatherName,
    groomName: plan.groomName,
    groomFatherName: plan.groomFatherName,
    preferredLocations: plan.preferredLocations,
    status: "prospect",
    isDemo: false,
    primaryContactUserId: userId,
    leadId: plan.leadId,
    createdBy: plan.actorId,
  };
}

export function toContactData(
  plan: ConvertPlan,
  accountId: string,
  userId: string,
): AccountContactWriteData {
  return {
    accountId,
    name: plan.contact.name,
    relation: plan.contact.relation,
    email: plan.contact.email,
    phone: plan.contact.phone,
    isDecisionMaker: plan.contact.isDecisionMaker,
    userId,
    createdBy: plan.actorId,
  };
}

function convertCoupleOf(request: LeadConvertRequest): ConvertCouple {
  return {
    brideName: request.brideName || null,
    brideFatherName: request.brideFatherName || null,
    groomName: request.groomName || null,
    groomFatherName: request.groomFatherName || null,
  };
}

/**
 * Build the convert plan: every field defaults from the lead, so the request may carry only the email.
 * A bride and groom given together name the account after the couple (D-158).
 */
export function buildConvertPlan(
  leadId: string,
  lead: NonNullable<Awaited<ReturnType<LeadsRepository["findById"]>>>,
  request: LeadConvertRequest,
  actorId: string,
): ConvertPlan {
  const couple = convertCoupleOf(request);
  const title = coupleTitle(couple);
  return {
    leadId,
    previousStatus: lead.status,
    accountName: title ?? request.accountName ?? lead.name,
    coupleNames: title ?? request.coupleNames ?? null,
    ...couple,
    preferredLocations: request.preferredLocations ?? null,
    contact: {
      name: request.primaryContact.name ?? lead.name,
      relation: request.primaryContact.relation ?? DEFAULT_CONTACT_RELATION,
      email: request.primaryContact.email,
      phone: request.primaryContact.phone ?? lead.phone ?? null,
      isDecisionMaker: request.primaryContact.isDecisionMaker,
    },
    actorId,
  };
}
