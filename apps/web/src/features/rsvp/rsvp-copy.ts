import type { HouseholdLanguage } from "@ampm/core";

import { EN, type RsvpCopy } from "./rsvp-copy.en";
import { HI } from "./rsvp-copy.hi";
import { useRsvpLanguage } from "./rsvp-language";

export type { RsvpCopy };

/** One catalogue for each language of the guest pages. */
export const RSVP_COPY: Readonly<Record<HouseholdLanguage, RsvpCopy>> = { en: EN, hi: HI };

/** The guest pages' words in the language on screen. */
export const useRsvpCopy = (): RsvpCopy => RSVP_COPY[useRsvpLanguage().language];

/** The pages' title in each language. */
export const RSVP_TITLES = { en: EN.metaTitle, hi: HI.metaTitle } as const;

/** For what is drawn before a language is known: the page's title, and a link's preview. */
export const RSVP_META = { title: EN.metaTitle, description: EN.metaDescription } as const;
