import { z } from "zod";

import { CLOCK_TIME, endsAfter } from "../clock-times";
import { isoDateTime, storableText, uuid } from "./common";

/*
 * Contracts for a wedding's functions (module F, phase 2 slice 1f): the Mehendi, the Sangeet and the rest,
 * and the programme of each (TW-34, TW-35). A time is on the clock where the wedding is, "19:30", and a
 * function belongs to one day though it may run past midnight. The family's own views are the narrower
 * contracts at the end (CP-22, CP-23), without the team's notes, the logistics or the readiness.
 */

/** Where a function is held: at one of the wedding's hotels, at a venue outside them, or not settled yet. */
export const functionVenueKind = z.enum(["hotel_venue", "external_venue", "tbd"]);
export type FunctionVenueKind = z.infer<typeof functionVenueKind>;

/** Where a function stands (permission-matrix §7, "Function status"). A cancelled one never comes back. */
export const functionStatus = z.enum(["planned", "confirmed", "cancelled"]);
export type FunctionStatus = z.infer<typeof functionStatus>;

/** How ready a function is, worked out from its checklist (A-26); nobody sets it by hand before the day. */
export const functionReadiness = z.enum([
  "not_started",
  "in_progress",
  "blocked",
  "ready",
  "live",
  "completed",
]);
export type FunctionReadiness = z.infer<typeof functionReadiness>;

const functionType = z.object({ id: uuid, key: z.string(), name: z.string() });

/** The place a function is held at. */
export const functionVenue = z.object({
  id: uuid,
  name: z.string(),
  /** The hotel it is part of; null for a venue outside the wedding's hotels. */
  hotelName: z.string().nullable(),
  /** The most people it holds; null when nobody has written it. */
  capacity: z.number().int().nullable(),
});
export type FunctionVenue = z.infer<typeof functionVenue>;

/** One function as the wedding's team reads it (TW-34). */
export const weddingFunction = z.object({
  id: uuid,
  type: functionType,
  name: z.string(),
  functionDate: z.iso.date(),
  startTime: z.string().nullable(),
  /** The next morning's when it is earlier than the start (`endsNextDay`). */
  endTime: z.string().nullable(),
  venueKind: functionVenueKind,
  /** Null while the venue is not settled. */
  venue: functionVenue.nullable(),
  guestEstimate: z.number().int().nullable(),
  theme: z.string().nullable(),
  dressCode: z.string().nullable(),
  status: functionStatus,
  /** When it was cancelled; null for one that was not. */
  cancelledAt: isoDateTime.nullable(),
  readinessStatus: functionReadiness,
  /** Parking, power, the way in for the band: the team's own, never sent to the family. */
  logisticsNotes: z.string().nullable(),
  /** RESTRICTED-NOTES: the team's own, never sent to the family. */
  internalNotes: z.string().nullable(),
  updatedAt: isoDateTime,
});
export type WeddingFunction = z.infer<typeof weddingFunction>;

/** A wedding's functions, by day and then by the time they start; those with no time yet come last. */
export const weddingFunctionList = z.object({ items: z.array(weddingFunction) });
export type WeddingFunctionList = z.infer<typeof weddingFunctionList>;

const placeOption = z.object({
  id: uuid,
  name: z.string(),
  capacity: z.number().int().nullable(),
});

/** What the function form offers: the kinds in use, each hotel's venues, and the venues outside them. */
export const functionOptions = z.object({
  types: z.array(functionType),
  hotels: z.array(z.object({ id: uuid, name: z.string(), venues: z.array(placeOption) })),
  venues: z.array(placeOption),
});
export type FunctionOptions = z.infer<typeof functionOptions>;

const NOTES_MAX = 10_000;

/** Text that may be left empty, which is stored as nothing. */
const optionalText = (max: number) =>
  storableText()
    .max(max)
    .nullable()
    .transform((text) => (text === "" ? null : text));

const clockTime = z.string().regex(CLOCK_TIME, "Enter a time, such as 19:30");

/** One fault of a request, on the field it belongs to. */
interface FieldFault<Field extends string> {
  readonly path: Field;
  readonly message: string;
}

/**
 * What is wrong with a start and an end taken together, on the end; null when nothing is. A form asks it of
 * what is typed, and the API of what would be stored.
 *
 * @example
 * timesFault("19:30", "01:00"); // null: it runs past midnight
 * timesFault(null, "22:00"); // { path: "endTime", message: "Enter a start time too" }
 */
export function timesFault(
  startTime: string | null,
  endTime: string | null,
): FieldFault<"endTime"> | null {
  if (endTime === null) return null;
  if (startTime === null) return { path: "endTime", message: "Enter a start time too" };
  if (endsAfter(startTime, endTime)) return null;
  return { path: "endTime", message: "The end must come after the start" };
}

/** A venue as a request names it: its kind, and the one place that kind asks for. */
interface VenueChoice {
  readonly venueKind: FunctionVenueKind;
  readonly hotelVenueId?: string | null | undefined;
  readonly externalVenueId?: string | null | undefined;
}

/** A place missing for its kind, or given for another kind, each on its own field (AC-07.5). */
function venueFaults(choice: VenueChoice): FieldFault<keyof VenueChoice>[] {
  const faults: FieldFault<keyof VenueChoice>[] = [];
  const place = (path: "hotelVenueId" | "externalVenueId", kind: FunctionVenueKind) => {
    const given = (choice[path] ?? null) !== null;
    if (choice.venueKind === kind && !given) faults.push({ path, message: "Choose a venue" });
    if (choice.venueKind !== kind && given) {
      faults.push({ path, message: "This does not go with the kind of venue chosen" });
    }
  };
  place("hotelVenueId", "hotel_venue");
  place("externalVenueId", "external_venue");
  return faults;
}

type Refinement = z.core.$RefinementCtx;

function report(ctx: Refinement, faults: readonly (FieldFault<string> | null)[]): void {
  for (const fault of faults) {
    if (fault) ctx.addIssue({ code: "custom", path: [fault.path], message: fault.message });
  }
}

const functionFields = {
  functionTypeId: uuid,
  name: storableText().min(1).max(255),
  functionDate: z.iso.date(),
  startTime: clockTime.nullable(),
  endTime: clockTime.nullable(),
  venueKind: functionVenueKind,
  hotelVenueId: uuid.nullable(),
  externalVenueId: uuid.nullable(),
  guestEstimate: z.number().int().min(0).max(100_000).nullable(),
  theme: optionalText(255),
  dressCode: optionalText(255),
  logisticsNotes: optionalText(NOTES_MAX),
  internalNotes: optionalText(NOTES_MAX),
};

/** Add a function (TW-34). Only its kind, its name and its day must be given. */
export const weddingFunctionCreateRequest = z
  .object({
    ...functionFields,
    startTime: functionFields.startTime.default(null),
    endTime: functionFields.endTime.default(null),
    venueKind: functionVenueKind.default("tbd"),
    hotelVenueId: functionFields.hotelVenueId.default(null),
    externalVenueId: functionFields.externalVenueId.default(null),
    guestEstimate: functionFields.guestEstimate.default(null),
    theme: functionFields.theme.default(null),
    dressCode: functionFields.dressCode.default(null),
    logisticsNotes: functionFields.logisticsNotes.default(null),
    internalNotes: functionFields.internalNotes.default(null),
  })
  .strict()
  .superRefine((request, ctx) => {
    report(ctx, [...venueFaults(request), timesFault(request.startTime, request.endTime)]);
  });
export type WeddingFunctionCreateRequest = z.infer<typeof weddingFunctionCreateRequest>;
/** The same as a form sends it: what has a default may be left out. */
export type WeddingFunctionCreateInput = z.input<typeof weddingFunctionCreateRequest>;

const SOMETHING = "Nothing to change";
const changesSomething = (request: object): boolean => Object.keys(request).length > 0;

/**
 * Edit a function. Only the fields sent change; its venue is sent whole, the kind with the place. Its status
 * is not here: it is confirmed and cancelled through routes of their own.
 */
export const weddingFunctionUpdateRequest = z
  .object(functionFields)
  .partial()
  .strict()
  .refine(changesSomething, SOMETHING)
  .superRefine(({ venueKind, ...request }, ctx) => {
    const { startTime, endTime } = request;
    if (venueKind !== undefined) report(ctx, venueFaults({ venueKind, ...request }));
    else if (request.hotelVenueId !== undefined || request.externalVenueId !== undefined) {
      report(ctx, [{ path: "venueKind", message: "Say what kind of venue this is" }]);
    }
    if (startTime !== undefined && endTime !== undefined) {
      report(ctx, [timesFault(startTime, endTime)]);
    }
  });
export type WeddingFunctionUpdateRequest = z.infer<typeof weddingFunctionUpdateRequest>;
export type WeddingFunctionUpdateInput = z.input<typeof weddingFunctionUpdateRequest>;

/** What the creative team may change of a function: how it looks (permission-matrix §5.6). */
export const weddingFunctionLookRequest = z
  .object({ theme: functionFields.theme, dressCode: functionFields.dressCode })
  .partial()
  .strict()
  .refine(changesSomething, SOMETHING);
export type WeddingFunctionLookRequest = z.infer<typeof weddingFunctionLookRequest>;

/** What hospitality may change of a function: the notes on how it is run (permission-matrix §5.6). */
export const weddingFunctionLogisticsRequest = z
  .object({ logisticsNotes: functionFields.logisticsNotes })
  .strict();
export type WeddingFunctionLogisticsRequest = z.infer<typeof weddingFunctionLogisticsRequest>;

/** One line of a function's programme, as the team reads it (TW-35). */
export const programmeItem = z.object({
  id: uuid,
  startTime: z.string(),
  endTime: z.string().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  /** Whether the family reads it. */
  clientVisible: z.boolean(),
});
export type ProgrammeItem = z.infer<typeof programmeItem>;

/** A function's programme in the order it happens, past midnight included (`intoFunction`). */
export const functionProgramme = z.object({ items: z.array(programmeItem) });
export type FunctionProgramme = z.infer<typeof functionProgramme>;

const programmeFields = {
  startTime: clockTime,
  endTime: clockTime.nullable(),
  title: storableText().min(1).max(255),
  description: optionalText(NOTES_MAX),
  clientVisible: z.boolean(),
};

/**
 * Add a line to a programme. Left out, `clientVisible` is what the writer may give it: shared with the
 * family by one who may share, and the team's own from anyone else.
 */
export const programmeItemCreateRequest = z
  .object({
    ...programmeFields,
    endTime: programmeFields.endTime.default(null),
    description: programmeFields.description.default(null),
    clientVisible: programmeFields.clientVisible.optional(),
  })
  .strict()
  .superRefine(({ startTime, endTime }, ctx) => report(ctx, [timesFault(startTime, endTime)]));
export type ProgrammeItemCreateRequest = z.infer<typeof programmeItemCreateRequest>;
export type ProgrammeItemCreateInput = z.input<typeof programmeItemCreateRequest>;

/** Edit a line of a programme. Only the fields sent change. */
export const programmeItemUpdateRequest = z
  .object(programmeFields)
  .partial()
  .strict()
  .refine(changesSomething, SOMETHING)
  .superRefine(({ startTime, endTime }, ctx) => {
    if (startTime !== undefined && endTime !== undefined) {
      report(ctx, [timesFault(startTime, endTime)]);
    }
  });
export type ProgrammeItemUpdateRequest = z.infer<typeof programmeItemUpdateRequest>;
export type ProgrammeItemUpdateInput = z.input<typeof programmeItemUpdateRequest>;

/** Where a function is held, as the family reads it. */
export const clientFunctionVenue = z.object({
  name: z.string(),
  hotelName: z.string().nullable(),
  /** A venue outside the hotels says where it is; a hotel has a page of its own. */
  address: z.string().nullable(),
});

/** One function as the wedding's own family reads it (CP-22). A cancelled one stays, with its date. */
export const clientFunction = z.object({
  id: uuid,
  type: functionType.omit({ id: true }),
  name: z.string(),
  functionDate: z.iso.date(),
  startTime: z.string().nullable(),
  endTime: z.string().nullable(),
  venue: clientFunctionVenue.nullable(),
  guestEstimate: z.number().int().nullable(),
  theme: z.string().nullable(),
  dressCode: z.string().nullable(),
  status: functionStatus,
  cancelledAt: isoDateTime.nullable(),
});
export type ClientFunction = z.infer<typeof clientFunction>;

/** The family's functions, in the team's order. */
export const clientFunctionList = z.object({ items: z.array(clientFunction) });
export type ClientFunctionList = z.infer<typeof clientFunctionList>;

/** One function with the lines of its programme AMPM has shared (CP-23). */
export const clientFunctionDetail = clientFunction.extend({
  programme: z.array(programmeItem.omit({ clientVisible: true })),
});
export type ClientFunctionDetail = z.infer<typeof clientFunctionDetail>;
