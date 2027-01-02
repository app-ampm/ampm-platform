import {
  leadCreateRequest,
  passedWeddingDate,
  type ContactPreference,
  type LeadCreateRequest,
} from "@ampm/core";

import { DAY_PASSED_MESSAGE } from "../consultancy/new-request.form";

/*
 * The New lead form (TW-10, D-234): a lead Sales take by hand from a call or an Instagram message.
 * Pure: the draft the sheet edits, and the request it builds, checked by the API's own schema so a
 * field the API would refuse is named here first.
 */

export interface NewLeadDraft {
  readonly name: string;
  readonly source: string | null;
  readonly phone: string;
  readonly email: string;
  readonly contactPreference: ContactPreference | null;
  readonly wedding: { readonly from?: string | undefined; readonly to?: string | undefined };
  readonly destinationId: string | null;
  readonly guestEstimate: string;
  readonly requirements: string;
  /** Take the lead yourself; otherwise it lands unassigned, at New. */
  readonly assignToMe: boolean;
}

export function emptyNewLeadDraft(): NewLeadDraft {
  return {
    name: "",
    source: null,
    phone: "",
    email: "",
    contactPreference: null,
    wedding: {},
    destinationId: null,
    guestEstimate: "",
    requirements: "",
    assignToMe: true,
  };
}

export type NewLeadField = "name" | "source" | "phone" | "email" | "wedding" | "guestEstimate";

/** The fields that can be wrong, top to bottom, by the names over them. */
export const NEW_LEAD_LABELS: Readonly<Record<NewLeadField, string>> = {
  name: "Name",
  source: "Source",
  phone: "Phone",
  email: "Email",
  wedding: "Wedding dates",
  guestEstimate: "Guests",
};
export const NEW_LEAD_ORDER = [
  "name",
  "source",
  "phone",
  "email",
  "wedding",
  "guestEstimate",
] as const satisfies readonly NewLeadField[];
export type NewLeadErrors = Partial<Record<NewLeadField, string>>;

export type NewLeadBuild =
  | { readonly ok: true; readonly body: LeadCreateRequest }
  | { readonly ok: false; readonly errors: NewLeadErrors };

const FIELD_OF: Record<string, NewLeadField> = {
  name: "name",
  source: "source",
  phone: "phone",
  email: "email",
  tentativeDateFrom: "wedding",
  tentativeDateTo: "wedding",
  guestEstimate: "guestEstimate",
};

const MESSAGES: Partial<Record<NewLeadField, string>> = {
  source: "Choose where the lead came from",
};

const text = (value: string): string | undefined => value.trim() || undefined;

function guestCount(value: string): number | undefined | null {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return /^\d{1,6}$/.test(trimmed) ? Number(trimmed) : null;
}

function weddingPassed({ wedding }: NewLeadDraft): boolean {
  const dates = { tentativeDateFrom: wedding.from, tentativeDateTo: wedding.to };
  return passedWeddingDate(dates, new Date()) !== null;
}

function candidate(draft: NewLeadDraft, meId: string | undefined, guests: number | undefined) {
  return {
    name: draft.name,
    source: draft.source ?? "",
    phone: text(draft.phone),
    email: text(draft.email),
    contactPreference: draft.contactPreference ?? undefined,
    tentativeDateFrom: draft.wedding.from,
    tentativeDateTo: draft.wedding.to,
    destinationId: draft.destinationId ?? undefined,
    guestEstimate: guests,
    requirements: text(draft.requirements),
    ownerUserId: draft.assignToMe ? meId : undefined,
  };
}

/**
 * The request for the draft, or the message for each field the API would refuse. With neither a phone
 * nor an email, only the phone says so: an email left empty is not a wrong one.
 */
export function buildNewLead(draft: NewLeadDraft, meId: string | undefined): NewLeadBuild {
  const guests = guestCount(draft.guestEstimate);
  const parsed = leadCreateRequest.safeParse(candidate(draft, meId, guests ?? undefined));
  const errors: NewLeadErrors = {};
  if (guests === null) errors.guestEstimate = "Enter a number of guests";
  if (weddingPassed(draft)) errors.wedding = DAY_PASSED_MESSAGE;
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = FIELD_OF[String(issue.path[0])];
      if (field === "email" && !text(draft.email)) continue;
      if (field && !errors[field]) errors[field] = MESSAGES[field] ?? issue.message;
    }
  }
  if (Object.keys(errors).length > 0 || !parsed.success) return { ok: false, errors };
  return { ok: true, body: parsed.data };
}
