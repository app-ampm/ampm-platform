// The typed client alone, without the package's React provider: this module runs in server components.
import { createApiClient } from "@ampm/api-client/client";
import {
  publicDestinationView,
  publicDestinationsResponse,
  type PublicDestinationCard,
  type PublicDestinationView,
} from "@ampm/core";
import { z } from "zod";

import { env } from "@/env";

/**
 * How long the site reuses an answer before asking the API again, in seconds. A hotel's cover link is
 * signed for 15 minutes, so a page kept for 5 never shows a dead photo.
 */
export const DESTINATIONS_REVALIDATE_SECONDS = 300;

/** A slow API must not hold the page: past this, the read gives up. */
const TIMEOUT_MS = 3000;

/** The fetch the readers use; injectable so tests need no network. */
export type DestinationsFetch = (input: string, init: RequestInit) => Promise<Response>;

const listEnvelope = z.object({ data: publicDestinationsResponse });
const pageEnvelope = z.object({ data: publicDestinationView });

/** The API's signed photo paths, made absolute against the API, as the apps' typed client does. */
const media = createApiClient({ baseUrl: env.NEXT_PUBLIC_API_URL });

function read(path: string, request: DestinationsFetch): Promise<Response> {
  return request(`${env.NEXT_PUBLIC_API_URL}${path}`, {
    next: { revalidate: DESTINATIONS_REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/**
 * Every destination the team marks public (PUB-04, D-241), name-ordered, or null when the API cannot
 * say: the page then says so instead of failing.
 *
 *   const destinations = await fetchPublicDestinations();
 */
export async function fetchPublicDestinations(
  request: DestinationsFetch = fetch,
): Promise<PublicDestinationCard[] | null> {
  try {
    const response = await read("/hotels/public/destinations", request);
    if (!response.ok) return null;
    const parsed = listEnvelope.safeParse(await response.json());
    return parsed.success ? parsed.data.data.items : null;
  } catch {
    return null;
  }
}

/**
 * One destination's page, its showcase hotels' covers made absolute; null when it is not public (the
 * API's 404, so the site's not-found page). Any other failure throws, and the site's error page offers
 * to try again.
 *
 *   const destination = await fetchPublicDestination("udaipur");
 */
export async function fetchPublicDestination(
  slug: string,
  request: DestinationsFetch = fetch,
): Promise<PublicDestinationView | null> {
  const response = await read(`/hotels/public/destinations/${encodeURIComponent(slug)}`, request);
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) throw new Error(`The destination could not be read (${response.status}).`);
  const destination = pageEnvelope.parse(await response.json()).data;
  return {
    ...destination,
    hotels: destination.hotels.map((hotel) => ({
      ...hotel,
      coverUrl: media.mediaUrl(hotel.coverUrl),
    })),
  };
}

/**
 * What the team wrote about each destination, for the comparison: a page of the API each, kept as long as the rest. One
 * that cannot be read is left out, so the page never fails for it.
 *
 *   const details = await fetchDestinationDetails(destinations ?? []);
 */
export async function fetchDestinationDetails(
  destinations: readonly Pick<PublicDestinationCard, "slug">[],
  request: DestinationsFetch = fetch,
): Promise<readonly PublicDestinationView[]> {
  const pages = await Promise.all(
    destinations.map(({ slug }) => fetchPublicDestination(slug, request).catch(() => null)),
  );
  return pages.filter((page) => page !== null);
}

/**
 * The regions the filter offers: those the team entered on the public destinations, in name order of
 * their first destination, each once. A destination with no region shows under All only.
 *
 *   regionsOf([{ region: "Rajasthan" }, { region: null }, { region: "Rajasthan" }]); // ["Rajasthan"]
 */
export function regionsOf(
  destinations: readonly Pick<PublicDestinationCard, "region">[],
): string[] {
  const regions: string[] = [];
  for (const { region } of destinations) {
    if (region && !regions.includes(region)) regions.push(region);
  }
  return regions;
}
