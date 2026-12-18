import { z } from "zod";

import { catalogueSlug } from "./hotels-admin.js";

/*
 * Contracts for the public website's destinations (PUB-04, W8 slice 8a-1, D-241). A destination the team
 * marks public (`public_visible`, active, not deleted) is PUBLIC, and so are the hotels it marks
 * `public_showcase` there, as their name and a cover photo only (permission-matrix §4 PUBLIC; wireframes
 * PUB-04: no rates, rooms, venues, contacts or verification data, no hotel detail page). Strict objects,
 * so nothing internal can reach the site.
 */

/** A destination's public address on the site, `/destinations/<slug>`: the catalogue's slug rule. */
export const publicDestinationSlug = catalogueSlug;

/**
 * One destination on the site's grid: its name, the region the filter groups it by (as the team enters
 * it), its state and what it gives a wedding.
 *
 * @example
 * publicDestinationCard.parse({ slug: "udaipur", name: "Udaipur", region: "Rajasthan", state: "Rajasthan", description: null });
 */
export const publicDestinationCard = z
  .object({
    slug: publicDestinationSlug,
    name: z.string(),
    region: z.string().nullable(),
    state: z.string().nullable(),
    description: z.string().nullable(),
  })
  .strict();
export type PublicDestinationCard = z.infer<typeof publicDestinationCard>;

/** `GET /hotels/public/destinations`: every public destination, name-ordered (a small reference set). */
export const publicDestinationsResponse = z
  .object({ items: z.array(publicDestinationCard) })
  .strict();
export type PublicDestinationsResponse = z.infer<typeof publicDestinationsResponse>;

/**
 * A hotel AMPM shows at a destination: its name and a short-lived signed link to its cover photo (a
 * photo marked public), or null for the placeholder. Never an id, a rate or a contact.
 */
export const publicShowcaseHotel = z
  .object({
    name: z.string(),
    coverUrl: z.string().nullable(),
  })
  .strict();
export type PublicShowcaseHotel = z.infer<typeof publicShowcaseHotel>;

/** `GET /hotels/public/destinations/:slug`: the destination's page, with its season, travel and hotels. */
export const publicDestinationView = publicDestinationCard
  .extend({
    bestSeason: z.string().nullable(),
    gettingThere: z.string().nullable(),
    hotels: z.array(publicShowcaseHotel),
  })
  .strict();
export type PublicDestinationView = z.infer<typeof publicDestinationView>;

/** The page's path parameter. */
export const publicDestinationParam = z.object({ slug: publicDestinationSlug }).strict();
