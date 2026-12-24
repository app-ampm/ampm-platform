import { Injectable } from "@nestjs/common";
import { decideBeforeRead, holdsKey } from "@ampm/policy";
import type { StaffDashboard } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { EnquiryCounts } from "../consultancy/enquiry-counts.js";
import { LeadCounts } from "../crm/leads/lead-counts.js";
import { SubscriptionCounts } from "../crm/subscriptions/subscription-counts.js";
import { HotelFreshnessCounts } from "../hotels/hotel-freshness-counts.js";

/**
 * The read key of what each card counts (D-233): a role gets a card only when it may read that list. A
 * Project Manager's enquiry grant reaches their own weddings only, so their card counts those, as the
 * queue lists them (D-306). The subscription card follows the Finance area's report key.
 * The hotel card follows the rate cards' read key; the app shows it only where the hotel catalogue area
 * it opens is shown too.
 */
export const DASHBOARD_CARD_KEYS = {
  leads: "crm.leads.read",
  enquiries: "consultancy.enquiries.read",
  hotels: "hotels.rate_cards_rate_items.read",
  subscriptions: "reports.subscription_status_payment_history.read",
} as const;

type CardKey = keyof typeof DASHBOARD_CARD_KEYS;

/** The cards whose count narrows to the caller's own weddings, as the route of their list does. */
const ACROSS_PROJECTS: ReadonlySet<CardKey> = new Set(["enquiries"]);

/**
 * The staff dashboard (TW-01, D-233): each card's counts, from its own module with that module's scope,
 * or null for a card the caller's role may not see. The guard's own decision (decideBeforeRead) decides
 * each card, so a card and the list it opens can never disagree about who sees them.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly leads: LeadCounts,
    private readonly enquiries: EnquiryCounts,
    private readonly hotels: HotelFreshnessCounts,
    private readonly subscriptions: SubscriptionCounts,
  ) {}

  async forStaff(principal: Principal, now: Date = new Date()): Promise<StaffDashboard> {
    const access = accessFor(principal);
    const enquiries = access("enquiries");
    const [leads, waiting, hotels, subscriptions] = await Promise.all([
      access("leads") ? this.leads.fresh(now) : null,
      enquiries ? this.enquiries.waitingOnAmpm(principal, enquiries) : null,
      access("hotels") ? this.hotels.staleRates() : null,
      access("subscriptions") ? this.subscriptions.expiring() : null,
    ]);
    return { leads, enquiries: waiting, hotels, subscriptions };
  }
}

/** The caller's access to each card's list, as the permission guard would grant it, or null. */
function accessFor(principal: Principal): (card: CardKey) => Access | null {
  const caller = toPolicyPrincipal(principal);
  return (card) => {
    const key = DASHBOARD_CARD_KEYS[card];
    const decision = decideBeforeRead(caller, key);
    if (decision.allowed && decision.scope) return { key, scope: decision.scope };
    return ACROSS_PROJECTS.has(card) && holdsKey(caller, key) ? { key, scope: "assigned" } : null;
  };
}
