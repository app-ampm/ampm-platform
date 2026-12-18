import type { MetadataRoute } from "next";

import { env } from "@/env";
import { destinationHref } from "@/features/destinations/destinations-content";
import { fetchPublicDestinations } from "@/features/destinations/public-destinations";

// Read per request: the destinations come from the team's data (D-241).
export const dynamic = "force-dynamic";

/** The site's own pages (the (site) group), in the order the top bar and footer list them. */
export const SITE_PAGES = [
  "/",
  "/about",
  "/services",
  "/how-it-works",
  "/destinations",
  "/contact",
  "/privacy",
  "/terms",
  "/refunds",
] as const;

/**
 * sitemap.xml (8a-1, D-241): the site's pages and a page per destination the team marks public. Built
 * whether or not indexing is on, so it is ready at launch; robots.txt points to it only then. When the
 * API cannot say, the destinations are left out rather than the sitemap failing.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const destinations = (await fetchPublicDestinations()) ?? [];
  const paths = [...SITE_PAGES, ...destinations.map((item) => destinationHref(item.slug))];
  return paths.map((path) => ({ url: `${env.NEXT_PUBLIC_SITE_URL}${path}` }));
}
