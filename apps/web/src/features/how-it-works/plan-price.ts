import {
  clientAmount,
  formatAmount,
  plansResponse,
  type PlanPublicView,
  type PlanType,
} from "@ampm/core";
import { z } from "zod";

import { env } from "@/env";

/** The API's envelope around the public plan catalogue (`GET /crm/plans`). */
const plansEnvelope = z.object({ data: plansResponse });

/** How long the site reuses the fetched catalogue before asking the API again, in seconds. */
export const PLAN_PRICE_REVALIDATE_SECONDS = 300;

/** A slow API must not hold the page: past this, the page renders without the catalogue. */
const PLAN_PRICE_TIMEOUT_MS = 3000;

/** The fetch the reader uses; injectable so tests need no network. */
export type PlanFetch = (input: string, init: RequestInit) => Promise<Response>;

/**
 * The plans on sale, as the public catalogue lists them, or null when the API cannot say. Plans and
 * prices are configuration a Super Admin changes without a deploy (TW-92, AC-02.9 / AC-25.4), so the
 * site reads the catalogue instead of carrying them. Next keeps the answer for five minutes, so
 * visitors do not each reach the rate-limited endpoint.
 *
 *   const plans = await fetchActivePlans();
 */
export async function fetchActivePlans(
  request: PlanFetch = fetch,
): Promise<PlanPublicView[] | null> {
  try {
    const response = await request(`${env.NEXT_PUBLIC_API_URL}/crm/plans`, {
      next: { revalidate: PLAN_PRICE_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(PLAN_PRICE_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const parsed = plansEnvelope.safeParse(await response.json());
    return parsed.success ? parsed.data.data.items : null;
  } catch {
    return null;
  }
}

/** A plan's price as the page shows it ("₹50,000"). */
export function planPriceText(plan: Pick<PlanPublicView, "price">): string {
  return formatAmount(clientAmount(plan.price.minor, plan.price.currency));
}

/**
 * The cheapest plan of a type on sale (the catalogue lists cheapest first), or null when none is or the
 * catalogue could not be read.
 */
export function planOfType(
  plans: readonly PlanPublicView[] | null,
  type: PlanType,
): PlanPublicView | null {
  return plans?.find((item) => item.planType === type) ?? null;
}

/** The days a calendar month can have: a plan that runs one of these is sold as a month. */
const MONTH_DAYS = { min: 28, max: 31 } as const;

/** How long a plan's price buys ("for one month", "for 90 days"), or null for a plan with no term. */
export function planTermText(plan: Pick<PlanPublicView, "termDays">): string | null {
  const { termDays } = plan;
  if (termDays === null) return null;
  const isMonth = termDays >= MONTH_DAYS.min && termDays <= MONTH_DAYS.max;
  return isMonth ? "for one month" : `for ${termDays} days`;
}
