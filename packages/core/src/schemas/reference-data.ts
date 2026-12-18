import { z } from "zod";

import { uuid } from "./common.js";
import { ACCESS_HELP_SOURCE_KEY } from "./leads.js";
import { serviceCategory } from "./service-agreements.js";

/*
 * TW-93 reference data (W7 slice 7d-1): the lead sources Sales files leads under and the service types
 * AMPM sells, each with whether it is charged on top of the plan. A Super Admin adds lead sources,
 * renames and retires both; a source's key and a service's key never change, so a rename relabels
 * every existing record without touching it (AC-25.1). Whether a service is chargeable stays in the
 * `consultancy.chargeable_services` configuration entry, which the enquiry form already reads.
 */

/**
 * The lead sources the platform files leads under itself: the public enquiry (`website`) and the
 * sign-in screens' access-help form (D-230). They can be renamed but never retired.
 */
export const SYSTEM_LEAD_SOURCE_KEYS: readonly string[] = ["website", ACCESS_HELP_SOURCE_KEY];

const LEAD_SOURCE_KEY_MAX = 64;

/**
 * The stable key a new lead source is filed under, from its name: lowercase words joined by
 * underscores, starting with a letter.
 *
 * @example leadSourceKeyFor("Instagram — Spring 2027"); // "instagram_spring_2027"
 */
export function leadSourceKeyFor(name: string): string {
  const words = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (words === "") return "";
  const key = /^[a-z]/.test(words) ? words : `source_${words}`;
  return key.slice(0, LEAD_SOURCE_KEY_MAX).replace(/_+$/, "");
}

const referenceName = z.string().trim().min(2).max(80);

/** A lead source as the reference-data screen lists it, retired ones included. */
export const referenceLeadSource = z
  .object({
    id: uuid,
    sourceKey: z.string(),
    name: z.string(),
    isActive: z.boolean(),
    isSystem: z.boolean(),
    leadCount: z.number().int().min(0),
  })
  .strict();
export type ReferenceLeadSource = z.infer<typeof referenceLeadSource>;

/**
 * A service type as the reference-data screen lists it. `canBeChargeable` is false for a catalogue
 * row whose key the platform does not know, which the configuration entry cannot name.
 */
export const referenceServiceType = z
  .object({
    id: uuid,
    serviceKey: z.string(),
    name: z.string(),
    category: serviceCategory,
    isActive: z.boolean(),
    chargeable: z.boolean(),
    canBeChargeable: z.boolean(),
  })
  .strict();
export type ReferenceServiceType = z.infer<typeof referenceServiceType>;

/** `GET /crm/reference-data`. */
export const referenceDataView = z
  .object({
    leadSources: z.array(referenceLeadSource),
    serviceTypes: z.array(referenceServiceType),
  })
  .strict();
export type ReferenceDataView = z.infer<typeof referenceDataView>;

/** `POST /crm/lead-sources`: the key comes from the name (`leadSourceKeyFor`). */
export const leadSourceCreateRequest = z
  .object({ name: referenceName })
  .strict()
  .refine((body) => leadSourceKeyFor(body.name).length >= 2, {
    message: "Use at least two letters or digits",
    path: ["name"],
  });
export type LeadSourceCreateRequest = z.infer<typeof leadSourceCreateRequest>;

const SOMETHING_TO_CHANGE = { message: "Change at least one thing" };

/** `PATCH /crm/lead-sources/:id`. */
export const leadSourceUpdateRequest = z
  .object({ name: referenceName.optional(), isActive: z.boolean().optional() })
  .strict()
  .refine((body) => body.name !== undefined || body.isActive !== undefined, SOMETHING_TO_CHANGE);
export type LeadSourceUpdateRequest = z.infer<typeof leadSourceUpdateRequest>;

/** `PATCH /crm/service-types/:id`. */
export const serviceTypeUpdateRequest = z
  .object({
    name: referenceName.optional(),
    isActive: z.boolean().optional(),
    chargeable: z.boolean().optional(),
  })
  .strict()
  .refine(
    (body) =>
      body.name !== undefined || body.isActive !== undefined || body.chargeable !== undefined,
    SOMETHING_TO_CHANGE,
  );
export type ServiceTypeUpdateRequest = z.infer<typeof serviceTypeUpdateRequest>;
