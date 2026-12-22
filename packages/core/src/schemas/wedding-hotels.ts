import { z } from "zod";

import { normaliseHotelPhone } from "../hotel-phone";
import { storableText, uuid } from "./common";
import { hotelContactView } from "./hotels-admin";

/*
 * Contracts for where a wedding happens (TW-33, phase 2 slice 1e, D-311): its hotels, each in a role, and
 * the venues outside them, such as a temple or a lawn. Staff only: the family's own page is a narrower
 * contract (CP-21), without the notes and the contacts that are here.
 */

/** What a hotel is to the wedding: the main one, more rooms, or its venues alone. */
export const weddingHotelRole = z.enum(["primary", "overflow", "venue_only"]);
export type WeddingHotelRole = z.infer<typeof weddingHotelRole>;

/** One of a hotel's people, as the wedding's team rings them. RESTRICTED-CONTACT. */
export const weddingHotelContact = hotelContactView.omit({ hotelId: true });
export type WeddingHotelContact = z.infer<typeof weddingHotelContact>;

/** One hotel of a wedding. */
export const weddingHotel = z.object({
  /** The hotel's place on this wedding, which a change names; the hotel itself is `hotel.id`. */
  id: uuid,
  hotel: z.object({ id: uuid, name: z.string(), destinationName: z.string() }),
  role: weddingHotelRole,
  /** The team's own; never sent to the family. */
  notes: z.string().nullable(),
  /** The main contact first. Absent, not empty, for a role that may not read them. */
  contacts: z.array(weddingHotelContact).optional(),
});
export type WeddingHotel = z.infer<typeof weddingHotel>;

/** Who to ask for at a venue. RESTRICTED-CONTACT. */
export const externalVenueContact = z.object({
  name: z.string().nullable(),
  phone: z.string().nullable(),
});
export type ExternalVenueContact = z.infer<typeof externalVenueContact>;

/** A venue outside the wedding's hotels. */
export const externalVenue = z.object({
  id: uuid,
  name: z.string(),
  address: z.string().nullable(),
  /** How many people it holds. */
  capacity: z.number().int().nullable(),
  /** The team's own; never sent to the family. */
  notes: z.string().nullable(),
  /** Absent for a role that may not read contacts; null when nobody has written one. */
  contact: externalVenueContact.nullable().optional(),
});
export type ExternalVenue = z.infer<typeof externalVenue>;

/** Where a wedding happens: the main hotel first, then the others and the venues by name. */
export const weddingPlaces = z.object({
  hotels: z.array(weddingHotel),
  venues: z.array(externalVenue),
});
export type WeddingPlaces = z.infer<typeof weddingPlaces>;

const NOTES_MAX = 10_000;

/** Text that may be left empty, which is stored as nothing. */
const optionalText = (max: number) =>
  storableText()
    .max(max)
    .nullable()
    .transform((text) => (text === "" ? null : text));

/** Put a hotel on a wedding. A new main hotel leaves the earlier one there for more rooms. */
export const weddingHotelAddRequest = z
  .object({
    hotelId: uuid,
    role: weddingHotelRole,
    notes: optionalText(NOTES_MAX).default(null),
  })
  .strict();
export type WeddingHotelAddRequest = z.infer<typeof weddingHotelAddRequest>;
/** The same as a form sends it: the notes may be left out. */
export type WeddingHotelAddInput = z.input<typeof weddingHotelAddRequest>;

/** Change what a hotel is to the wedding, or the team's notes on it. Only the fields sent change. */
export const weddingHotelUpdateRequest = z
  .object({ role: weddingHotelRole, notes: optionalText(NOTES_MAX) })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type WeddingHotelUpdateRequest = z.infer<typeof weddingHotelUpdateRequest>;

/** Why a venue's phone is refused, in the words the form and the API both use. */
export const VENUE_PHONE_REFUSAL = "Enter a full phone number, such as +91 141 234 5678.";

/** A venue's phone, landline or mobile, as a hotel contact's is stored (E.164, India by default). */
const venuePhone = storableText()
  .max(255)
  .nullable()
  .transform((text, ctx) => {
    if (text === null || text === "") return null;
    const phone = normaliseHotelPhone(text);
    if (phone !== null) return phone;
    ctx.addIssue({ code: "custom", message: VENUE_PHONE_REFUSAL });
    return z.NEVER;
  });

const venueFields = {
  name: storableText().min(1).max(255),
  address: optionalText(NOTES_MAX),
  capacity: z.number().int().min(1).max(100_000).nullable(),
  notes: optionalText(NOTES_MAX),
  contactName: optionalText(255),
  contactPhone: venuePhone,
};

/** Add a venue outside the wedding's hotels. Only its name must be given. */
export const externalVenueCreateRequest = z
  .object({
    ...venueFields,
    address: venueFields.address.default(null),
    capacity: venueFields.capacity.default(null),
    notes: venueFields.notes.default(null),
    contactName: venueFields.contactName.default(null),
    contactPhone: venueFields.contactPhone.default(null),
  })
  .strict();
export type ExternalVenueCreateRequest = z.infer<typeof externalVenueCreateRequest>;
/** The same as a form sends it: all but the name may be left out. */
export type ExternalVenueCreateInput = z.input<typeof externalVenueCreateRequest>;

/** Edit a venue. Only the fields sent change. */
export const externalVenueUpdateRequest = z
  .object(venueFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type ExternalVenueUpdateRequest = z.infer<typeof externalVenueUpdateRequest>;
export type ExternalVenueUpdateInput = z.input<typeof externalVenueUpdateRequest>;
