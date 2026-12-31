import {
  entitlementModuleLabel,
  formatNearDay,
  type EntitlementModule,
  type MeResponse,
} from "@ampm/core";
import type { IconName } from "@ampm/ui";

/** The first word of the principal's name for the "Hello, Ananya" eyebrow; null when the name is blank. */
export function firstName(name: string): string | null {
  const [first] = name.trim().split(/\s+/);
  return first ? first : null;
}

/** The screen's greeting eyebrow, or nothing when the principal has no usable name. */
export function greeting(name: string): string | undefined {
  const first = firstName(name);
  return first ? `Hello, ${first}` : undefined;
}

/**
 * Whether hotel discovery is active: the subscription reaches every hotel (permission-matrix §3).
 * A demo, project or agreement principal reaches a scoped set only and still sees the activation page.
 */
export function isDiscoveryActive(me: MeResponse): boolean {
  return me.entitlements.hotelReach.includes("all_hotels");
}

/** Whether the principal may open a scoped hotel set without the full subscription. */
export function canBrowseHotels(me: MeResponse): boolean {
  return me.entitlements.modules.includes("hotel_discovery");
}

/** Whether the principal may track hotel-consultancy requests (Flow-2). */
export function hasHotelAssistance(me: MeResponse): boolean {
  return me.entitlements.modules.includes("hotel_assistance");
}

/** What a client gets from a plan's module, in a sentence; the rest go by their own names. */
const PROMISE: Partial<Record<EntitlementModule, { icon: IconName; text: string }>> = {
  hotel_discovery: { icon: "hotel", text: "Every hotel we’ve checked, with its rates" },
  saved_hotels: { icon: "columns", text: "Save the ones you like and compare them side by side" },
  hotel_assistance: { icon: "calendar-check", text: "Ask about your dates, as often as you like" },
  live_chat: { icon: "message", text: "Someone at AMPM to answer your questions" },
};

/** One line of what a plan includes. */
export function planPromise(module: EntitlementModule): { icon: IconName; text: string } {
  return PROMISE[module] ?? { icon: "check", text: entitlementModuleLabel(module) };
}

/** A plan's length as people say it: "a month" for its 28 to 31 days, "a year", else "10 days". */
export function termWords(days: number): string {
  if (days >= 28 && days <= 31) return "a month";
  if (days === 365 || days === 366) return "a year";
  return days === 1 ? "a day" : `${days} days`;
}

const DAY_MS = 86_400_000;

/**
 * When a plan bought now would run: "Open from today, 6 November, to 5 December.", or, bought before the running
 * one ends, "Starts 6 December, when this one ends, and runs to 5 January."
 */
export function termSpan(days: number, now: Date, startsAfter?: string | null): string {
  const waits = startsAfter ? Date.parse(startsAfter) > now.getTime() : false;
  const start = waits && startsAfter ? new Date(startsAfter) : now;
  const end = new Date(start.getTime() + days * DAY_MS).toISOString();
  const from = formatNearDay(start.toISOString(), now);
  const to = formatNearDay(end, now);
  return waits
    ? `Starts ${from}, when this one ends, and runs to ${to}.`
    : `Open from today, ${from}, to ${to}.`;
}

/**
 * Where a plan's purchase stands on this screen: not started, started and waiting for its payment, or
 * paid and activating (from the payment's first tap until `/me` brings the new entitlements).
 */
export type PaymentPhase = "idle" | "pending" | "activating";

export function paymentPhase(pendingId: string | null, activating: boolean): PaymentPhase {
  if (pendingId === null) return "idle";
  return activating ? "activating" : "pending";
}
