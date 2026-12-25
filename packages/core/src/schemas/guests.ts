import { z } from "zod";

import { cursorQuery, isoDateTime, optionalText, page, storableText, uuid } from "./common";
import { optionalEmail, optionalPhone } from "./contact-fields";

/*
 * The people a wedding invites, as its team reads them (module J, TW-50 and TW-51, D-354). A guest is one person,
 * children too, and belongs to one household (`households.ts`). What a guest is allergic to or needs, and what the
 * team notes, are in `guest-private.ts`, each behind its own permission: none is ever in a list. No client reads
 * any of these.
 */

/** Whose guests they are. */
export const guestSide = z.enum(["bride", "groom", "both", "other"]);
export type GuestSide = z.infer<typeof guestSide>;

/** How the guest came onto the list. */
export const guestSource = z.enum(["client_list", "ampm_entry", "self_added", "import"]);
export type GuestSource = z.infer<typeof guestSource>;

export const guestAgeBand = z.enum(["adult", "child", "infant"]);
export type GuestAgeBand = z.infer<typeof guestAgeBand>;

export const dietaryPreference = z.enum(["veg", "non_veg", "jain", "vegan", "eggetarian", "other"]);
export type DietaryPreference = z.infer<typeof dietaryPreference>;

/** Where a guest stands on the list. One taken off is `removed`, and no list shows it again. */
export const guestStatus = z.enum(["draft", "invited", "confirmed", "removed"]);
export type GuestStatus = z.infer<typeof guestStatus>;

/** What a guest answered for one function. `tentative` is the team's word alone, and never counts as coming. */
export const attendanceStatus = z.enum(["no_response", "attending", "not_attending", "tentative"]);
export type AttendanceStatus = z.infer<typeof attendanceStatus>;

/** A child's age in full years; adults and infants have none. */
export const CHILD_AGE_MAX = 17;
export const GUEST_PHONE_REFUSAL = "Enter a full phone number, such as +91 98765 43210.";
export const GUEST_EMAIL_REFUSAL = "Enter an email address, such as name@example.com.";
export const CHILD_AGE_REFUSAL = "Only a child has an age here";

/** A function guests can be asked to: its name, and its kind's key (`mehendi`), which its colour follows. */
const functionNamed = { name: z.string(), kind: z.string() };

/** A function the guest is invited to, and what they answered. */
export const guestInvited = z
  .object({ functionId: uuid, ...functionNamed, status: attendanceStatus })
  .strict();
export type GuestInvited = z.infer<typeof guestInvited>;

/** One of the wedding's functions, for a form that asks who comes to what. */
export const guestFunction = z.object({ id: uuid, ...functionNamed, date: z.iso.date() }).strict();
export type GuestFunction = z.infer<typeof guestFunction>;

/** The most functions a guest is asked to in one change. */
export const GUEST_FUNCTIONS_MAX = 50;
export const guestFunctionIds = z.array(uuid).max(GUEST_FUNCTIONS_MAX);

const guestFields = {
  id: uuid,
  salutation: z.string().nullable(),
  firstName: z.string(),
  lastName: z.string().nullable(),
  ageBand: guestAgeBand,
  age: z.number().int().nullable(),
  /** The one AMPM writes to for the household. */
  isPrimary: z.boolean(),
  /** E.164, as is the WhatsApp number. */
  phone: z.string().nullable(),
  whatsappNumber: z.string().nullable(),
  email: z.string().nullable(),
  dietaryPreference: dietaryPreference.nullable(),
  status: guestStatus,
  source: guestSource,
  /** The functions they are invited to, the soonest first. Absent for a reader who may not see replies. */
  invitedTo: z.array(guestInvited).optional(),
};

/** One person of a household. */
export const guest = z
  .object({
    ...guestFields,
    /** Who they are to the couple ("Groom's cousin"). */
    relationToCouple: z.string().nullable(),
    city: z.string().nullable(),
    country: z.string().nullable(),
    specialRequests: z.string().nullable(),
    updatedAt: isoDateTime,
  })
  .strict();
export type Guest = z.infer<typeof guest>;

/** One person in the list of guests, with the household they came with. */
export const guestListItem = z
  .object({
    ...guestFields,
    projectId: uuid,
    household: z
      .object({
        id: uuid,
        name: z.string(),
        side: guestSide,
        tier: z.string().nullable(),
        /** How many people are in it. */
        guests: z.number().int(),
      })
      .strict(),
  })
  .strict();
export type GuestListItem = z.infer<typeof guestListItem>;

export const guestPage = page(guestListItem);
export type GuestPage = z.infer<typeof guestPage>;

const filterFields = {
  projectId: uuid.optional(),
  /** Words in the guest's name, the household's, or digits of the guest's numbers; every one of them must be there. */
  search: storableText().min(1).max(100).optional(),
  tier: storableText().min(1).max(60).optional(),
  dietaryPreference: dietaryPreference.optional(),
  source: guestSource.optional(),
  /** Invited to this function; with `attendance`, who answered so for it. Only for a reader of replies. */
  functionId: uuid.optional(),
  /** Answered so for `functionId`, or for any function when none is named. Only for a reader of replies. */
  attendance: attendanceStatus.optional(),
};

/** The guests over every wedding the reader is on, or of one of them. */
export const guestListQuery = cursorQuery.extend({
  ...filterFields,
  cursor: uuid.optional(),
  side: guestSide.optional(),
  sort: z.enum(["name", "household"]).default("name"),
});
export type GuestListQuery = z.infer<typeof guestListQuery>;

/** Everyone the list's filters leave on one wedding, for a change to all of them at once. */
export const guestsMatching = z
  .object({ ...filterFields, side: guestSide.optional() })
  .omit({ projectId: true })
  .strict();
export type GuestsMatching = z.infer<typeof guestsMatching>;

/** The same filters without the side, whose own numbers the counts give. */
export const guestCountsQuery = z.object(filterFields);
export type GuestCountsQuery = z.infer<typeof guestCountsQuery>;

/** How many guests the filters leave, in all, on each side and with each kind of food; and in how many households. */
export const guestCounts = z
  .object({
    guests: z.number().int(),
    households: z.number().int(),
    /** Only the sides that have any, as with the food; `null` is a guest nobody has asked. */
    sides: z.array(z.object({ side: guestSide, guests: z.number().int() }).strict()),
    diets: z.array(
      z.object({ diet: dietaryPreference.nullable(), guests: z.number().int() }).strict(),
    ),
  })
  .strict();
export type GuestCounts = z.infer<typeof guestCounts>;

const writeFields = {
  salutation: optionalText(32),
  firstName: storableText().min(1).max(100),
  lastName: optionalText(100),
  relationToCouple: optionalText(255),
  ageBand: guestAgeBand,
  age: z.number().int().min(1).max(CHILD_AGE_MAX).nullable(),
  phone: optionalPhone(GUEST_PHONE_REFUSAL),
  whatsappNumber: optionalPhone(GUEST_PHONE_REFUSAL),
  email: optionalEmail(GUEST_EMAIL_REFUSAL),
  city: optionalText(100),
  country: optionalText(100),
  dietaryPreference: dietaryPreference.nullable(),
  specialRequests: optionalText(2_000),
};

/** Whether an age stands with an age band: only a child has one. */
export const isAgeOfBand = (ageBand: GuestAgeBand, age: number | null): boolean =>
  age === null || ageBand === "child";

/** One person added to a household. Only a first name must be given; an adult unless said otherwise. */
export const guestCreateRequest = z
  .object({
    ...writeFields,
    salutation: writeFields.salutation.default(null),
    lastName: writeFields.lastName.default(null),
    relationToCouple: writeFields.relationToCouple.default(null),
    ageBand: writeFields.ageBand.default("adult"),
    age: writeFields.age.default(null),
    phone: writeFields.phone.default(null),
    whatsappNumber: writeFields.whatsappNumber.default(null),
    email: writeFields.email.default(null),
    city: writeFields.city.default(null),
    country: writeFields.country.default(null),
    dietaryPreference: writeFields.dietaryPreference.default(null),
    specialRequests: writeFields.specialRequests.default(null),
    /** What they are asked to from the start; whoever may not ask guests to functions leaves it out. */
    functionIds: guestFunctionIds.default([]),
  })
  .strict()
  .refine(({ ageBand, age }) => isAgeOfBand(ageBand, age), {
    path: ["age"],
    message: CHILD_AGE_REFUSAL,
  });
export type GuestCreateRequest = z.infer<typeof guestCreateRequest>;
export type GuestCreateInput = z.input<typeof guestCreateRequest>;

/** A change of one person: what is left out stays. Making them the main contact takes it from whoever was. */
export const guestUpdateRequest = z
  .object({ ...writeFields, isPrimary: z.literal(true) })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type GuestUpdateRequest = z.infer<typeof guestUpdateRequest>;
export type GuestUpdateInput = z.input<typeof guestUpdateRequest>;
