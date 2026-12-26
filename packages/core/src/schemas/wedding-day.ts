import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";

/*
 * What every page of the wedding day shares (phase 4): the function a thing is for, the people it may be given to, and
 * what a phone says of a change it makes on the day.
 */

/** A function as the pages of the day head their parts. Its start is on the clock in India. */
export const dayFunction = z
  .object({
    id: uuid,
    name: z.string(),
    /** Its kind, which gives it its colour: "sangeet". */
    typeKey: z.string(),
    functionDate: z.iso.date(),
    startTime: z.string().nullable(),
    venue: z.string().nullable(),
    /** When it really began; null for one that is still to come (D-419). */
    wentLiveAt: isoDateTime.nullable(),
    /** When it ended; one that has begun and not ended is going on now. */
    endedAt: isoDateTime.nullable(),
  })
  .strict();
export type DayFunction = z.infer<typeof dayFunction>;

/** Somebody of AMPM's on the wedding. */
export const dayPerson = z.object({ id: uuid, name: z.string() }).strict();
export type DayPerson = z.infer<typeof dayPerson>;

/** The same with the number to call them on; null for somebody who gave none. */
export const dayContact = dayPerson.extend({ phone: z.string().nullable() }).strict();
export type DayContact = z.infer<typeof dayContact>;

const HOLDER_NAME_MAX = 120;

/** Whose something is: somebody of AMPM's, or a name typed in for somebody who is not, such as the hotel. */
export const dayHolder = z.object({ userId: uuid.nullable(), name: z.string() }).strict();
export type DayHolder = z.infer<typeof dayHolder>;

export const dayHolderSent = z
  .union([
    z.object({ userId: uuid }).strict(),
    z.object({ name: storableText().min(1).max(HOLDER_NAME_MAX) }).strict(),
  ])
  .nullable();
export type DayHolderSent = z.infer<typeof dayHolderSent>;

/** A vendor of the wedding, by the option it was chosen as. */
export const dayVendor = z.object({ optionId: uuid, name: z.string() }).strict();
export type DayVendor = z.infer<typeof dayVendor>;
/** One something may be given to, with what it is there for. */
export const dayVendorChoice = dayVendor.extend({ category: z.string() }).strict();
export type DayVendorChoice = z.infer<typeof dayVendorChoice>;

/** The version of a record a change was made on. It goes up by one with each. */
export const seenVersion = z.number().int().positive();

/**
 * What a phone says of a change it makes on the day, whatever is changed: the version it saw, and when it really
 * happened, which is earlier than when it is sent after a time without a signal.
 */
export const dayChange = {
  version: seenVersion,
  happenedAt: isoDateTime.optional(),
};
