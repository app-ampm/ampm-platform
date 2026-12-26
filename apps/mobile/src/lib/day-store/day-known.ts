import { z } from "zod";

import {
  dayPhonePolicy,
  indiaDay,
  isoDateTime,
  keptOwnWedding,
  keptWedding,
  uuid,
  type DayPerson,
  type KeptOwnWedding,
  type KeptWeddings,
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
  /** Those of a family, on the phone of one of theirs (D-417): the team's are never among them. */
  own: z.array(keptOwnWedding).default([]),
  closesAfterHours: z.number().positive(),
  /** When their sign-in ends; null until AMPM has said. */
  signInEndsAt: isoDateTime.nullable().default(null),
  /** When AMPM last answered, and the latest the phone's clock has stood at. */
  heardAt: z.number(),
  latestAt: z.number(),
});
export type DayKnown = z.infer<typeof dayKnown>;

/** What AMPM says of the weddings to keep now: the team's, or a family's own. */
export type ToldToKeep = KeptWeddings & { readonly own?: KeptOwnWedding[] | undefined };

/** The same phone, once AMPM has said that. */
export const withTold = (known: DayKnown, { own = [], ...told }: ToldToKeep): DayKnown => ({
  ...known,
  ...told,
  own,
});

/** Somebody's phone that has just heard who they are, and not yet which weddings it keeps. */
export const newlyKnown = (
  { userId, name }: { readonly userId: string; readonly name: string },
  now: Date,
): DayKnown => ({
  ownerId: userId,
  ownerName: name,
  weddings: [],
  own: [],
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

/** The weddings a phone keeps, the team's or a family's own. */
export type WeddingsKept = Pick<DayKnown, "weddings" | "own">;

/** Those to be read now: one whose days are over goes, even if AMPM couldn't say so. */
export function weddingsNow({ weddings, own }: WeddingsKept, now: Date): WeddingsKept {
  const isNow = ({ until }: { readonly until: string }): boolean => until >= indiaDay(now);
  return { weddings: weddings.filter(isNow), own: own.filter(isNow) };
}

/** What each of them is called, by its id. */
export const namesOf = ({ weddings, own }: WeddingsKept): ReadonlyMap<string, string> =>
  new Map([...weddings, ...own].map(({ wedding }) => [wedding.id, wedding.name]));

/** The same without one of them. */
export const without = (known: DayKnown, projectId: string): DayKnown => ({
  ...known,
  weddings: known.weddings.filter(({ wedding }) => wedding.id !== projectId),
  own: known.own.filter(({ wedding }) => wedding.id !== projectId),
});

/** Whether a wedding is among those to be read now. */
export const keepsNow = (known: DayKnown, projectId: string | null, now: Date): boolean =>
  projectId !== null && namesOf(weddingsNow(known, now)).has(projectId);
