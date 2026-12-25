import { z } from "zod";
import {
  dietaryPreference,
  guestAgeBand,
  guestAnswerBy,
  travelMode,
  type DietaryPreference,
  type GuestAgeBand,
  type TravelDirection,
} from "@ampm/core";

import { keep, type SessionStore } from "@/lib/tab-link";

import { readJson, RSVP_DRAFT_KEY } from "./rsvp-session";

/* What a guest typed and chose and has not sent yet, kept in the tab as they go (AC-26.2). */

const needs = z.object({ allergies: z.string(), help: z.string() });
const brought = z.object({ id: z.string(), name: z.string(), ageBand: guestAgeBand });

const way = z.object({
  /** How they go; null while nobody said it. */
  mode: travelMode.nullable(),
  number: z.string(),
  date: z.string(),
  time: z.string(),
  needsPickup: z.boolean(),
});
export type WayDraft = z.infer<typeof way>;

const travel = z.object({
  arrival: way,
  departure: way,
  needsRoom: z.enum(["yes", "no"]).nullable(),
  wishes: z.string(),
});
export type TravelDraft = z.infer<typeof travel>;

const NO_WAY: WayDraft = { mode: null, number: "", date: "", time: "", needsPickup: false };
const NO_TRAVEL: TravelDraft = {
  arrival: NO_WAY,
  departure: NO_WAY,
  needsRoom: null,
  wishes: "",
};

const draft = z.object({
  who: z.object({ name: z.string(), phone: z.string() }),
  /** By guest, then by function: only what somebody pressed. */
  coming: z.record(z.string(), z.record(z.string(), z.boolean())),
  /** By guest: what they eat, once somebody pressed it. */
  food: z.record(z.string(), dietaryPreference),
  /** By guest: what the hospitality team has to know. */
  needs: z.record(z.string(), needs),
  /** Whom the household brings along; the id is the page's own. */
  brought: z.array(brought),
  /** Whether they want messages on WhatsApp, once somebody pressed it. */
  takesWhatsapp: z.boolean().nullable().default(null),
  /** How they travel and whether they need a room (GR-05). */
  travel: travel.default(NO_TRAVEL),
  /** A message to the RSVP team, not sent yet. */
  ask: z.object({ message: z.string(), answerBy: guestAnswerBy }),
  /**
   * The id these answers were sent under, so that sending them again is the same reply (AC-26.1). A change of them
   * takes it away: what comes after is another reply.
   */
  sendId: z.string().nullable(),
});
export type RsvpDraft = z.infer<typeof draft>;
export type Who = RsvpDraft["who"];
export type Needs = z.infer<typeof needs>;
export type Brought = z.infer<typeof brought>;
export type Asking = RsvpDraft["ask"];

export const NO_NEEDS: Needs = { allergies: "", help: "" };

export const EMPTY_DRAFT: RsvpDraft = {
  who: { name: "", phone: "" },
  coming: {},
  food: {},
  needs: {},
  brought: [],
  takesWhatsapp: null,
  travel: NO_TRAVEL,
  ask: { message: "", answerBy: "whatsapp" },
  sendId: null,
};

export const readDraft = (storage: SessionStore | null): RsvpDraft =>
  readJson(storage, RSVP_DRAFT_KEY, draft) ?? EMPTY_DRAFT;

export function keepDraft(storage: SessionStore | null, next: RsvpDraft): void {
  keep(storage, RSVP_DRAFT_KEY, next === EMPTY_DRAFT ? null : JSON.stringify(next));
}

/** The draft with other answers, which are no longer what was sent. */
const answering = (from: RsvpDraft, change: Partial<RsvpDraft>): RsvpDraft => ({
  ...from,
  ...change,
  sendId: null,
});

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
  return answering(from, { coming: { ...from.coming, [guestId]: ofGuest } });
}

export const withFood = (from: RsvpDraft, guestId: string, food: DietaryPreference): RsvpDraft =>
  answering(from, { food: { ...from.food, [guestId]: food } });

export const withNeeds = (from: RsvpDraft, guestId: string, change: Partial<Needs>): RsvpDraft =>
  answering(from, {
    needs: {
      ...from.needs,
      [guestId]: { ...(from.needs[guestId] ?? NO_NEEDS), ...change },
    },
  });

export const withWhatsapp = (from: RsvpDraft, takesWhatsapp: boolean): RsvpDraft =>
  answering(from, { takesWhatsapp });

/** With something else said of the room. */
export const withRoom = (
  from: RsvpDraft,
  change: Partial<Pick<TravelDraft, "needsRoom" | "wishes">>,
): RsvpDraft => answering(from, { travel: { ...from.travel, ...change } });

/** With one way changed; without how they go, nothing of it stays. */
export function withWay(
  from: RsvpDraft,
  direction: TravelDirection,
  change: Partial<WayDraft>,
): RsvpDraft {
  const next = change.mode === null ? NO_WAY : { ...from.travel[direction], ...change };
  return answering(from, { travel: { ...from.travel, [direction]: next } });
}

/** Once it is told, after the reply. */
export const withoutTravel = (from: RsvpDraft): RsvpDraft => ({ ...from, travel: NO_TRAVEL });

/** Somebody the household brings along, asked to whatever it is asked to. */
export const withBrought = (
  from: RsvpDraft,
  somebody: { readonly id: string; readonly name: string; readonly ageBand: GuestAgeBand },
): RsvpDraft => answering(from, { brought: [...from.brought, somebody] });

/** Without them, and without what was said of them. */
export function withoutBrought(from: RsvpDraft, id: string): RsvpDraft {
  const others = <T>(of: Readonly<Record<string, T>>): Record<string, T> =>
    Object.fromEntries(Object.entries(of).filter(([key]) => key !== id));
  return answering(from, {
    brought: from.brought.filter((one) => one.id !== id),
    coming: others(from.coming),
    food: others(from.food),
    needs: others(from.needs),
  });
}

/**
 * Whether anything of a reply was answered here and is still here: it goes once the reply is sent. The journey and the
 * room may still be told after it, so they are not of it.
 */
export const hasAnswers = ({ coming, food, needs: said, brought: more }: RsvpDraft): boolean =>
  [coming, food, said, more].some((part) => Object.keys(part).length > 0);

/** After the reply is sent: who they are and a message begun stay, and the answers go. */
export const afterSending = ({ who, ask }: RsvpDraft): RsvpDraft => ({ ...EMPTY_DRAFT, who, ask });
