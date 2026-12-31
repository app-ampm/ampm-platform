import { parseEnv } from "@ampm/core";
import { z } from "zod";

import { PORTAL_ADDRESS } from "./portal-address";

/**
 * Cloudflare's always-pass test site key: it works on any hostname, localhost included, and its dummy
 * token passes only a stub bot check (the local and test APIs); production's API refuses it.
 */
const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";

/**
 * The public site's configuration, read once (code.md). Next inlines `NEXT_PUBLIC_*` at build time.
 *
 * - `NEXT_PUBLIC_API_URL`: the API the enquiry form posts to (and the CSP's connect-src).
 * - `NEXT_PUBLIC_PORTAL_URL`: the client portal (the Expo web export) that "Client sign-in" opens at
 *   its `/sign-in`; locally the Expo dev server on 8082.
 * - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: the Cloudflare Turnstile widget the enquiry form draws, whose
 *   token is the enquiry's bot check. Public by design (it names the widget, the secret stays with the
 *   API). Production builds pass the widget "AMPM website"'s key (web.Dockerfile requires it).
 * - `NEXT_PUBLIC_SITE_URL`: the site's own origin, for the sitemap's absolute addresses and the pages'
 *   metadata base (D-241); web.Dockerfile defaults it to the live site.
 * - `SITE_INDEXING`: `on` lets search engines crawl and index the site; anything else (the default)
 *   keeps them out with robots.txt and a noindex on every page until AMPM launches (D-241). Read at run
 *   time on the server, so it is switched on the web container without a rebuild.
 * - `ANALYTICS_PROVIDER`, `ANALYTICS_SCRIPT_URL`, `ANALYTICS_SITE_ID`: the privacy-respecting visit
 *   counter (D-243). `off` (the default, and any value that is not a provider) loads nothing; `umami` or
 *   `plausible` with the tool's script address and the site's id there loads its script on the
 *   marketing pages and allows its origin in the CSP. Read at run time on the server, like
 *   `SITE_INDEXING`; a malformed address or id leaves the counter off rather than stopping the site.
 */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().url().default("http://localhost:3900"),
  NEXT_PUBLIC_PORTAL_URL: z.string().url().default("http://localhost:8082"),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z
    .string()
    .regex(/^\dx[\w-]+$/, "must be a Cloudflare Turnstile site key, such as 0x4AAAAAAA…")
    .default(TURNSTILE_TEST_SITE_KEY),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3417"),
  SITE_INDEXING: z.enum(["on", "off"]).catch("off"),
  ANALYTICS_PROVIDER: z.enum(["off", "umami", "plausible"]).catch("off"),
  ANALYTICS_SCRIPT_URL: z.string().url().optional().catch(undefined),
  ANALYTICS_SITE_ID: z
    .string()
    .regex(/^[\w.-]{1,100}$/)
    .optional()
    .catch(undefined),
});

/**
 * The parsed public configuration.
 *
 *   const response = await fetch(`${env.NEXT_PUBLIC_API_URL}/health`);
 */
export const env = parseEnv(publicEnvSchema, {
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_PORTAL_URL: PORTAL_ADDRESS,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  SITE_INDEXING: process.env.SITE_INDEXING,
  ANALYTICS_PROVIDER: process.env.ANALYTICS_PROVIDER,
  ANALYTICS_SCRIPT_URL: process.env.ANALYTICS_SCRIPT_URL,
  ANALYTICS_SITE_ID: process.env.ANALYTICS_SITE_ID,
});

/** Whether search engines may index the site (`SITE_INDEXING=on`); off until AMPM launches (D-241). */
export const isSiteIndexable = env.SITE_INDEXING === "on";
