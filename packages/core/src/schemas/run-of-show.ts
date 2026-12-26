import { z } from "zod";

import { isoDateTime, optionalText, storableText, uuid } from "./common";
import {
  dayChange,
  dayFunction,
  dayHolder,
  dayHolderSent,
  dayPerson,
  dayVendor,
  dayVendorChoice,
} from "./wedding-day";

/*
 * The run of show of a wedding's functions (module F, phase 4, TW-73, D-407): what happens when, and who calls it. It is
 * AMPM's own; what a family reads of an evening is its programme (`functionProgramme`).
 */

/** Where a cue is on the night. */
export const cueStatus = z.enum(["pending", "in_progress", "done", "skipped"]);
export type CueStatus = z.infer<typeof cueStatus>;

export const MAX_CUES = 200;
const TITLE_MAX = 255;
const TEXT_MAX = 2000;
/** The most that is written on why a cue is skipped. */
export const CUE_REASON_MAX = 1000;
/** The furthest a sheet moves at once, in minutes: two years, for a wedding that changed its days. */
export const CUE_SHIFT_MOST = 2 * 366 * 24 * 60;

const sentCueFields = {
  id: uuid,
  /** What happens: "Doors open", "The couple arrive by boat". */
  title: z.string(),
  startsAt: isoDateTime,
  endsAt: isoDateTime.nullable(),
  notes: z.string().nullable(),
  /** Who calls it: somebody of AMPM's, or somebody else by name. */
  caller: dayHolder.nullable(),
  vendor: dayVendor.nullable(),
};

/** A cue as it stood in a version the crew was sent. */
export const sentCue = z.object(sentCueFields).strict();
export type SentCue = z.infer<typeof sentCue>;

export const cue = z
  .object({
    ...sentCueFields,
    status: cueStatus,
    startedAt: isoDateTime.nullable(),
    endedAt: isoDateTime.nullable(),
    skipReason: z.string().nullable(),
    version: z.number().int().positive(),
  })
  .strict();
export type Cue = z.infer<typeof cue>;

/** The sheet the crew holds: what was sent last, which is never changed. */
export const sentRunOfShow = z
  .object({
    version: z.number().int().positive(),
    sentAt: isoDateTime,
    sentBy: z.string().nullable(),
    cues: z.array(sentCue),
  })
  .strict();
export type SentRunOfShow = z.infer<typeof sentRunOfShow>;

export const functionRunOfShow = z
  .object({
    function: dayFunction,
    /** Whether it has started, from when on everyone reads the same sheet. */
    isLive: z.boolean(),
    /** The sheet itself in the order of the clock; null for those who hold only what they were sent. */
    cues: z.array(cue).nullable(),
    sent: sentRunOfShow.nullable(),
    /** How many lines of its programme are not on the sheet yet; 0 for those who don't write it. */
    programmeLeft: z.number().int().nonnegative(),
  })
  .strict();
export type FunctionRunOfShow = z.infer<typeof functionRunOfShow>;

export const weddingRunOfShow = z
  .object({
    functions: z.array(functionRunOfShow),
    /** Who may call a cue, and which vendors one may stand for; nobody for those who only read. */
    people: z.array(dayPerson),
    vendors: z.array(dayVendorChoice),
  })
  .strict();
export type WeddingRunOfShow = z.infer<typeof weddingRunOfShow>;

/** What is wrong with the times a cue is sent with, here for the server and the form alike. */
export const cueTimesFault = (startsAt: string, endsAt: string | null): string | undefined =>
  endsAt === null || Date.parse(endsAt) >= Date.parse(startsAt)
    ? undefined
    : "It ends before it starts";

const cueFields = z
  .object({
    title: storableText().min(1, "Say what happens").max(TITLE_MAX),
    startsAt: isoDateTime,
    endsAt: isoDateTime.nullable(),
    notes: optionalText(TEXT_MAX),
    caller: dayHolderSent,
    vendorOptionId: uuid.nullable(),
  })
  .strict();

export const cueCreateRequest = cueFields.extend({ functionId: uuid }).strict();
export type CueCreateRequest = z.infer<typeof cueCreateRequest>;
export type CueCreateInput = z.input<typeof cueCreateRequest>;
/** Only what changes. */
export const cueUpdateRequest = cueFields
  .partial()
  .strict()
  .refine((sent) => Object.keys(sent).length > 0, "Change something");
export type CueUpdateRequest = z.infer<typeof cueUpdateRequest>;

const moveFields = { status: cueStatus, skipReason: optionalText(CUE_REASON_MAX).default(null) };

function saysWhySkipped(
  { status, skipReason }: { status: CueStatus; skipReason: string | null },
  ctx: z.RefinementCtx,
): void {
  if (status !== "skipped" || skipReason !== null) return;
  ctx.addIssue({ code: "custom", path: ["skipReason"], message: "Say why it is skipped" });
}

/** Where a cue goes, whatever its mover saw of it: all of it that a phone without a signal keeps. */
export const cueMoving = z.object(moveFields).strict().superRefine(saysWhySkipped);
export type CueMoving = z.infer<typeof cueMoving>;

/** Say where a cue is: one that is skipped says why. */
export const cueMoveRequest = z
  .object({ ...moveFields, ...dayChange })
  .strict()
  .superRefine(saysWhySkipped);
export type CueMoveRequest = z.infer<typeof cueMoveRequest>;
export type CueMoveInput = z.input<typeof cueMoveRequest>;

const shiftMinutes = z
  .number()
  .int()
  .min(-CUE_SHIFT_MOST)
  .max(CUE_SHIFT_MOST)
  .refine((minutes) => minutes !== 0, "Say by how much");

/** How far what is to come at a function moves: all of it that a phone without a signal keeps (D-420). */
export const cueShifting = z.object({ functionId: uuid, minutes: shiftMinutes }).strict();
export type CueShifting = z.infer<typeof cueShifting>;

/** Move what is still to come by some minutes, earlier or later: from one cue on, or all of it. */
export const cueShiftRequest = z
  .object({
    minutes: shiftMinutes,
    fromCueId: uuid.nullable().default(null),
    /** When that cue began on the screen it was moved on: two who press at once move the evening once (D-420). */
    seen: isoDateTime.nullable().default(null),
  })
  .strict();
export type CueShiftRequest = z.infer<typeof cueShiftRequest>;
export type CueShiftInput = z.input<typeof cueShiftRequest>;
