import { z } from "zod";
import type { RsvpGuest } from "@ampm/core";

import { keep, type SessionStore } from "@/lib/tab-link";

import { readJson, RSVP_DRAFT_KEY } from "./rsvp-session";

/* What a guest typed and chose and has not sent yet, kept in the tab as they go (AC-26.2). */

const draft = z.object({
  who: z.object({ name: z.string(), phone: z.string() }),
  /** By guest, then by function: only what somebody pressed. */
  coming: z.record(z.string(), z.record(z.string(), z.boolean())),
});
export type RsvpDraft = z.infer<typeof draft>;
export type Who = RsvpDraft["who"];

export const EMPTY_DRAFT: RsvpDraft = { who: { name: "", phone: "" }, coming: {} };

export const readDraft = (storage: SessionStore | null): RsvpDraft =>
  readJson(storage, RSVP_DRAFT_KEY, draft) ?? EMPTY_DRAFT;

export function keepDraft(storage: SessionStore | null, next: RsvpDraft): void {
  keep(storage, RSVP_DRAFT_KEY, next === EMPTY_DRAFT ? null : JSON.stringify(next));
}

/** One answer: who, to what, and whether they come. */
export interface ComingAnswer {
  readonly guestId: string;
  readonly functionId: string;
  readonly isComing: boolean;
}

/** The draft with one answer changed. */
export function withAnswer(from: RsvpDraft, answer: ComingAnswer): RsvpDraft {
  const { guestId, functionId, isComing } = answer;
  const ofGuest = { ...from.coming[guestId], [functionId]: isComing };
  return { ...from, coming: { ...from.coming, [guestId]: ofGuest } };
}

/**
 * What somebody answers for each function they are asked to: what was pressed here, else what AMPM knows already, else
 * yes. Whoever opens an invitation mostly comes, so the page starts with everybody coming and takes people off
 * (Rsvp-3-Coming); the check before it is sent shows every answer again.
 *
 * @example
 * comingOf(guest, draft.coming).get(sangeet.id); // true
 */
export function comingOf(
  { id, answers }: Pick<RsvpGuest, "id" | "answers">,
  pressed: RsvpDraft["coming"],
): ReadonlyMap<string, boolean> {
  return new Map(
    answers.map(({ functionId, isComing }) => [
      functionId,
      pressed[id]?.[functionId] ?? isComing ?? true,
    ]),
  );
}
