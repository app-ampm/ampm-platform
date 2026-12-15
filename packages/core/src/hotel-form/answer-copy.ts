import type { HotelFormSectionKey } from "../schemas/hotel-form-section-keys.js";

/*
 * The words around a hotel form section's answers read back (D-190 §5): each section's title and lead, the
 * summary's own words, and the one refresh question answer-lines.ts shows. Shared by the public form
 * (HF-06's summary, each section's page, HF-07's read-only answers) and the staff review's read-only
 * answers (plan §4.6). In one place until the public site's i18n arrives.
 */

/** A section's title on its page, the overview, the summary and the staff review, and the line under it. */
export const SECTION_TITLES: Readonly<
  Record<HotelFormSectionKey, { readonly title: string; readonly lead: string }>
> = {
  property: {
    title: "Property and location",
    lead: "Where the hotel is, how guests reach it, and what it offers.",
  },
  contact: {
    title: "Contact for weddings and events",
    lead: "Who AMPM's planners should speak to about a wedding or an event: up to 3 people.",
  },
  rooms: {
    title: "Rooms",
    lead: "Each kind of room, suite, villa or tent the hotel offers, and how many there are.",
  },
  venues: {
    title: "Venues",
    lead: "Each space a wedding function can use: halls, lawns, terraces, poolsides and more.",
  },
  booking_terms: {
    title: "Booking terms",
    lead: "What a wedding needs to book the hotel. AMPM keeps these to itself: couples never see them.",
  },
  food_beverage: {
    title: "Food and beverage",
    lead: "What your kitchens cook, and a few facts about food and drink. Menus are uploaded with the fact sheet soon.",
  },
  fact_sheet_media: {
    title: "Fact sheet, photos and floor plans",
    lead: "When your fact sheet was last updated. Uploads for the fact sheet, menus, photos and floor plans open here soon.",
  },
};

/** The refresh question whose answer the summary and the staff review show beside a "no changes" section. */
export const REFRESH_NO_LONGER_OFFERED = "Anything no longer offered or renamed?";

/**
 * The words of the hotel's answers read back (D-190 §5): the summary on HF-06 with its Edit links, the
 * read-only answers on HF-07, and the staff review (plan §4.6). The questions keep the words their sections
 * ask them in (field-copy.ts); these are the summary's own.
 */
export const ANSWERS_COPY = {
  heading: "Your answers",
  edit: "Edit",
  nothingYet: "Nothing answered yet.",
  noChanges: "Marked as no changes since last time.",
  /** A section a colleague saved after the review page read it (409 sectionsChanged). */
  changed: "Changed by a colleague",
  changedLine:
    "A colleague saved this section while you were reviewing. Check it before you submit.",
  km: (km: number) => `${km} km`,
  minutes: (minutes: number) => `${minutes} min`,
  layout: (name: string, guests: string) => (guests === "" ? name : `${name}: ${guests}`),
  joinParts: (parts: readonly string[]) => parts.join(" · "),
  joinChoices: (choices: readonly string[]) => choices.join(", "),
  joinLayouts: (layouts: readonly string[]) => layouts.join("; "),
} as const;
