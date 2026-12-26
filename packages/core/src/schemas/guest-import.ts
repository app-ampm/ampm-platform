import { z } from "zod";

import { optionalText, uuid } from "./common";
import { guestFunction, guestFunctionIds, guestSide } from "./guests";

/*
 * Guests from a family's own list, an Excel file or a CSV (module J, TW-58, AC-35.2 to AC-35.4, D-360). Three steps:
 * the file is read and its columns are answered; the team says what each one is and the server says what that would
 * add; then it is added. Nothing is on the wedding's list before the last. A column of identity numbers is dropped as
 * the file is read: it is never answered, kept or added.
 */

export const GUEST_IMPORT_MAX_BYTES = 5 * 1024 * 1024;
/** The most people in one file. */
export const GUEST_IMPORT_MAX_ROWS = 2_000;
export const GUEST_IMPORT_MAX_COLUMNS = 60;
/** How long a file that was read can still be added; then its rows are cleared. */
export const GUEST_IMPORT_TTL_HOURS = 24;
/** The most problems answered one by one; the count says how many there are. */
export const GUEST_IMPORT_PROBLEMS_SHOWN = 100;
/** The most cells put right on the page; a file with more is better put right itself. */
export const GUEST_IMPORT_FIXES_MAX = 200;

/** A list as a family might send it, with made-up people, for whoever asks what one looks like. */
export const GUEST_IMPORT_EXAMPLE: readonly (readonly string[])[] = [
  ["Name", "Mobile", "Household", "Side", "Food", "Age", "City", "Note for the team"],
  ["Kabir Sethi", "98100 11223", "Sethi", "Groom", "Veg", "", "Jaipur", "Rings after six"],
  ["Ishita Sethi", "98100 11224", "Sethi", "Groom", "Jain", "", "Jaipur", ""],
  ["Vihaan Sethi", "", "Sethi", "Groom", "Veg", "8", "Jaipur", ""],
  ["Lata Iyer", "98100 11225", "Iyer", "Bride", "Non-veg", "", "Chennai", ""],
];

/** What a column can be. `function` is one of the wedding's own, with who comes to it ("Yes"). */
export const guestImportField = z.enum([
  "name",
  "firstName",
  "lastName",
  "salutation",
  "household",
  "people",
  "side",
  "tier",
  "relationToCouple",
  "age",
  "phone",
  "whatsappNumber",
  "email",
  "city",
  "country",
  "dietaryPreference",
  "functions",
  "function",
  "specialRequests",
  "allergiesText",
  "accessibilityNeeds",
  "internalNotes",
]);
export type GuestImportField = z.infer<typeof guestImportField>;

/** What a guest needs, which only few people read. No column is taken for one of these unless the team says so. */
export const GUEST_IMPORT_PRIVATE_FIELDS = ["allergiesText", "accessibilityNeeds"] as const;

/** `private` looks like what a guest needs, and `identity` like the number of a paper, which AMPM never takes. */
export const guestImportColumnKind = z.enum(["plain", "private", "identity"]);
export type GuestImportColumnKind = z.infer<typeof guestImportColumnKind>;

const match = { field: guestImportField, functionId: uuid.nullable() };

export const guestImportColumn = z
  .object({
    /** Its place in the file, from 0. */
    index: z.number().int(),
    header: z.string(),
    kind: guestImportColumnKind,
    /** What the first two people have in it, null where it is blank. None for a column that is not `plain`. */
    samples: z.array(z.string().nullable()),
    /** What it looks like; null for one the team has to say, or that is left out. */
    suggestion: z.object(match).strict().nullable(),
  })
  .strict();
export type GuestImportColumn = z.infer<typeof guestImportColumn>;

/** Which sheet of a workbook to read, from 0; the first one with people in it when it is not said. */
export const guestImportFileQuery = z
  .object({ sheet: z.coerce.number().int().min(0).max(100).optional() })
  .strict();
export type GuestImportFileQuery = z.infer<typeof guestImportFileQuery>;

/** A file that was read, and what its columns can be. */
export const guestImportFile = z
  .object({
    id: uuid,
    people: z.number().int(),
    /** The sheets with people in them; one without a name for a CSV. */
    sheets: z.array(z.object({ index: z.number().int(), name: z.string().nullable() }).strict()),
    sheet: z.number().int(),
    columns: z.array(guestImportColumn),
    /** What this person may say a column is. */
    fields: z.array(guestImportField),
    /** The wedding's functions, the soonest first; none for whoever may not ask guests to them. */
    functions: z.array(guestFunction),
    tiers: z.array(z.string()),
  })
  .strict();
export type GuestImportFile = z.infer<typeof guestImportFile>;

const place = { line: z.number().int().min(1), column: z.number().int().min(0) };

const plannedColumn = z
  .object({
    index: place.column,
    field: guestImportField,
    functionId: uuid.nullable().default(null),
  })
  .strict();
export type GuestImportPlannedColumn = z.infer<typeof plannedColumn>;

const MATCHED_ONCE = "Two columns cannot be the same thing";
const NAME_NEEDED = "Say which column has the guests’ names";
const FUNCTION_NEEDED = "Say which function";

/** What a match stands for: a function's column is one of its own for each function. */
const meaning = ({ field, functionId }: GuestImportPlannedColumn): string =>
  field === "function" ? `${field}:${functionId}` : field;

const isEachOnce = (values: readonly unknown[]): boolean => new Set(values).size === values.length;

/** Many lists name a household on its first row alone; others leave it blank for somebody who comes on their own. */
export const guestImportBlankHousehold = z.enum(["own", "above"]);
export type GuestImportBlankHousehold = z.infer<typeof guestImportBlankHousehold>;

/** How the file is to be read, the same for the check and for adding them: the server keeps none of it. */
export const guestImportPlan = z
  .object({
    /** Only the columns to take; the others are left out. */
    columns: z
      .array(plannedColumn)
      .max(GUEST_IMPORT_MAX_COLUMNS)
      .refine((columns) => isEachOnce(columns.map(({ index }) => index)), MATCHED_ONCE)
      .refine((columns) => isEachOnce(columns.map(meaning)), MATCHED_ONCE)
      .refine(
        (columns) => columns.some(({ field }) => field === "name" || field === "firstName"),
        NAME_NEEDED,
      )
      .refine(
        (columns) =>
          columns.every(
            ({ field, functionId }) => (field === "function") === (functionId !== null),
          ),
        FUNCTION_NEEDED,
      ),
    /** Whose guests they are, where the file does not say. */
    side: guestSide,
    /** The group of a household the file gives none. */
    tier: optionalText(60).default(null),
    /** Where somebody is put whose household is blank below one that is not: with the row above, or on their own. */
    blankHousehold: guestImportBlankHousehold.default("own"),
    /** What everybody in the file is asked to. */
    functionIds: guestFunctionIds.default([]),
    /** What to read in place of what the file says there; empty reads nothing. */
    fixes: z
      .array(z.object({ ...place, text: z.string().trim().max(120) }).strict())
      .max(GUEST_IMPORT_FIXES_MAX)
      .default([]),
    /** The lines to add although they look like somebody on the list. */
    addAnyway: z.array(place.line).max(GUEST_IMPORT_MAX_ROWS).default([]),
  })
  .strict();
export type GuestImportPlan = z.infer<typeof guestImportPlan>;
export type GuestImportPlanInput = z.input<typeof guestImportPlan>;

/** A cell that does not read as what its column is. */
export const guestImportProblem = z
  .object({
    ...place,
    /** Who it is about, where the file says. */
    name: z.string().nullable(),
    text: z.string(),
    message: z.string(),
    /** The person is left out until it is put right; else they are added without it. */
    isLeftOut: z.boolean(),
  })
  .strict();
export type GuestImportProblem = z.infer<typeof guestImportProblem>;

/** Somebody in the file who looks like a guest on the list, or like somebody further up in the file. */
export const guestImportLookalike = z
  .object({
    line: place.line,
    name: z.string(),
    household: z.string(),
    /** What is the same: a phone number, an email address, or the name and the household's. */
    by: z.enum(["phone", "email", "name"]),
    /** Whom they look like; `line` when that is somebody in the file. */
    as: z
      .object({ name: z.string(), household: z.string(), line: z.number().int().nullable() })
      .strict(),
    isAdded: z.boolean(),
  })
  .strict();
export type GuestImportLookalike = z.infer<typeof guestImportLookalike>;

const added = {
  households: z.number().int(),
  guests: z.number().int(),
  /** The people in the file who are not added. */
  leftOut: z.number().int(),
};

/** What adding them would do. */
export const guestImportCheck = z
  .object({
    ...added,
    /** How many of them have a mobile or a WhatsApp number of their own. */
    withPhone: z.number().int(),
    /** The household with the most people, so one that is really several shows; null when nobody is added. */
    largest: z.object({ name: z.string(), guests: z.number().int() }).strict().nullable(),
    /** The people whose household is blank below one that is not, whatever the plan says of them. */
    blankHouseholds: z.number().int(),
    /** The households whose name is on the list already; they come in as households of their own. */
    householdsNamedAlike: z.number().int(),
    problems: z.array(guestImportProblem),
    problemCount: z.number().int(),
    lookalikes: z.array(guestImportLookalike),
  })
  .strict();
export type GuestImportCheck = z.infer<typeof guestImportCheck>;

export const guestImportResult = z.object(added).strict();
export type GuestImportResult = z.infer<typeof guestImportResult>;
