import { z } from "zod";

import {
  dayPhonePolicy,
  indiaDay,
  isoDateTime,
  keptWedding,
  uuid,
  type DayPerson,
} from "@ampm/core";

const HOUR_MS = 60 * 60_000;
const MINUTE_MS = 60_000;
/** A phone's clock is put right by a little now and then; more than this is somebody turning it back. */
const CLOCK_SLACK_MS = 5 * MINUTE_MS;

/** What the phone knows about what it keeps, written beside it. */
export const dayKnown = z.object({
  /** Whose it is: nobody else is ever shown it. */
  ownerId: uuid,
  /** As what they did without a signal is shown to them until AMPM has it. */
  ownerName: z.string(),
  weddings: z.array(keptWedding),
  closesAfterHours: z.number().positive(),
  /** When their sign-in ends; null until AMPM has said. */
  signInEndsAt: isoDateTime.nullable().default(null),
  /** When AMPM last answered, and the latest the phone's clock has stood at. */
  heardAt: z.number(),
  latestAt: z.number(),
});
export type DayKnown = z.infer<typeof dayKnown>;

/** Somebody's phone that has just heard who they are, and not yet which weddings it keeps. */
export const newlyKnown = (
  { userId, name }: { readonly userId: string; readonly name: string },
  now: Date,
): DayKnown => ({
  ownerId: userId,
  ownerName: name,
  weddings: [],
  closesAfterHours: dayPhonePolicy.parse({}).closesAfterHours,
  signInEndsAt: null,
  heardAt: now.getTime(),
  latestAt: now.getTime(),
});

export const ownerOf = ({ ownerId, ownerName }: DayKnown): DayPerson => ({
  id: ownerId,
  name: ownerName,
});

/**
 * Whether what is kept may be read: `over` once the phone has heard nothing from AMPM for too long, and `turned_back`
 * while its clock stands before a time it already showed, which would make it seem not over yet.
 */
export function standingOf(known: DayKnown, now: Date): "open" | "over" | "turned_back" {
  const at = now.getTime();
  if (at < known.latestAt - CLOCK_SLACK_MS) return "turned_back";
  return at > known.heardAt + known.closesAfterHours * HOUR_MS ? "over" : "open";
}

/** The same, a minute or more later; null while the difference isn't worth writing down. */
export function laterThan(known: DayKnown, now: Date): DayKnown | null {
  const latestAt = now.getTime();
  return latestAt - known.latestAt < MINUTE_MS ? null : { ...known, latestAt };
}

/** The same, once AMPM has answered; null while it answered less than a minute ago. */
export function heardAgain(known: DayKnown, now: Date): DayKnown | null {
  const at = now.getTime();
  const isNews = Math.abs(at - known.heardAt) >= MINUTE_MS || at < known.latestAt;
  return isNews ? { ...known, heardAt: at, latestAt: at } : null;
}

/** The weddings to be read now: one whose days are over goes, even if AMPM couldn't say so. */
export const weddingsNow = (known: DayKnown, now: Date): DayKnown["weddings"] =>
  known.weddings.filter(({ until }) => until >= indiaDay(now));

/** Whether a wedding is among them. */
export const keepsNow = (known: DayKnown, projectId: string | null, now: Date): boolean =>
  weddingsNow(known, now).some(({ wedding }) => wedding.id === projectId);
