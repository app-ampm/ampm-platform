/** The visit counters the site can load (D-243): both count without cookies or personal data. */
export type AnalyticsProvider = "umami" | "plausible";

/** The counter in use: which tool, its script, the site's id there, and the origin the CSP allows. */
export interface AnalyticsSetup {
  readonly provider: AnalyticsProvider;
  readonly scriptUrl: string;
  readonly siteId: string;
  readonly origin: string;
}

/** The three settings as the site's configuration parsed them (env.ts). */
export interface AnalyticsSettings {
  readonly ANALYTICS_PROVIDER: "off" | AnalyticsProvider;
  readonly ANALYTICS_SCRIPT_URL?: string | undefined;
  readonly ANALYTICS_SITE_ID?: string | undefined;
}

/** Local addresses, the only ones a script may come from over plain http (a check on this machine). */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Whether a script address may be loaded: https, or http on this machine only. */
function isLoadable(url: URL): boolean {
  return url.protocol === "https:" || (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname));
}

/**
 * The counter to load, or null while it is off (D-243). It is on only when a provider is named AND its
 * script address and the site's id are both given, so a half-set switch counts nothing.
 *
 * @example
 * analyticsSetup({ ANALYTICS_PROVIDER: "off" }); // null
 * analyticsSetup({
 *   ANALYTICS_PROVIDER: "umami",
 *   ANALYTICS_SCRIPT_URL: "https://stats.example.com/script.js",
 *   ANALYTICS_SITE_ID: "4f1c…",
 * }); // { provider: "umami", origin: "https://stats.example.com", … }
 */
export function analyticsSetup(settings: AnalyticsSettings): AnalyticsSetup | null {
  const { ANALYTICS_PROVIDER: provider, ANALYTICS_SCRIPT_URL: scriptUrl } = settings;
  const siteId = settings.ANALYTICS_SITE_ID;
  if (provider === "off" || scriptUrl === undefined || siteId === undefined) return null;
  const url = new URL(scriptUrl);
  if (!isLoadable(url)) return null;
  return { provider, scriptUrl: url.href, siteId, origin: url.origin };
}
