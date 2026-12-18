/** The site's own events (D-243): what the counter is told besides the page views it counts itself. */
export const ANALYTICS_EVENTS = {
  /** An enquiry the API accepted on /contact. */
  enquirySent: "enquiry_sent",
  /** The same, when it asked for a demo. */
  demoRequested: "demo_requested",
} as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

declare global {
  interface Window {
    /** Umami's script, once loaded. */
    umami?: { track(name: string): void };
    /** Plausible's script, once loaded. */
    plausible?: (name: string) => void;
  }
}

/**
 * Tells the counter an event happened, by name only: no form field, name or address goes with it. While
 * the counter is off its script is not on the page, so this does nothing.
 *
 *   trackEvent(ANALYTICS_EVENTS.enquirySent);
 */
export function trackEvent(name: AnalyticsEvent): void {
  if (typeof window === "undefined") return;
  window.umami?.track(name);
  window.plausible?.(name);
}

/**
 * The event for an enquiry the API accepted: a demo request or an enquiry.
 *
 * @example
 * enquiryEvent(true); // "demo_requested"
 */
export function enquiryEvent(requestedDemo: boolean): AnalyticsEvent {
  return requestedDemo ? ANALYTICS_EVENTS.demoRequested : ANALYTICS_EVENTS.enquirySent;
}
