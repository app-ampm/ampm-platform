import type { MetadataRoute } from "next";

import { env, isSiteIndexable } from "@/env";

// Read per request, so SITE_INDEXING switched on the container takes effect without a rebuild (D-241).
export const dynamic = "force-dynamic";

/**
 * robots.txt (8a-1, D-241): until AMPM launches the whole site is closed to crawlers; once
 * `SITE_INDEXING=on` they may read it, except the hotel information form and the guests' pages (they are
 * reached only from a private link and say noindex themselves), and they are pointed at the sitemap.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isSiteIndexable) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/hotel-form", "/rsvp"] },
    sitemap: `${env.NEXT_PUBLIC_SITE_URL}/sitemap.xml`,
  };
}
