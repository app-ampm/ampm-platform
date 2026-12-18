import { headers } from "next/headers";

import type { AnalyticsSetup } from "./analytics-setup";

/**
 * The attributes that tell each counter's script which site it counts. Umami is also told to count no
 * visit from a browser that asks not to be tracked.
 */
function siteAttributes(setup: AnalyticsSetup): Record<string, string> {
  return setup.provider === "umami"
    ? { "data-website-id": setup.siteId, "data-do-not-track": "true" }
    : { "data-domain": setup.siteId };
}

/**
 * The visit counter's script (D-243), drawn only while it is on. It carries the request's nonce
 * (middleware.ts), so the strict CSP runs it; the CSP allows the counter's origin only while it is on.
 * The (site) layout draws it, so the counter sees the marketing pages and never the hotel form.
 *
 *   {analytics === null ? null : <AnalyticsScript setup={analytics} />}
 */
export async function AnalyticsScript({ setup }: { readonly setup: AnalyticsSetup }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return <script async src={setup.scriptUrl} nonce={nonce} {...siteAttributes(setup)} />;
}
