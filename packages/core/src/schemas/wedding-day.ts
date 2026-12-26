import { z } from "zod";

import { isoDateTime, uuid } from "./common";

/*
 * What every page of the wedding day shares (phase 4): the function a thing is for, the people it may be given to, and
 * what a phone says of a change it makes on the day.
 */

/** A function as the pages of the day head their parts. Its start is on the clock in India. */
export const dayFunction = z
  .object({
    id: uuid,
    name: z.string(),
    functionDate: z.iso.date(),
    startTime: z.string().nullable(),
    venue: z.string().nullable(),
  })
  .strict();
export type DayFunction = z.infer<typeof dayFunction>;

/** Somebody of AMPM's on the wedding. */
export const dayPerson = z.object({ id: uuid, name: z.string() }).strict();
export type DayPerson = z.infer<typeof dayPerson>;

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
