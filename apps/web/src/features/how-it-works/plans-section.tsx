import Link from "next/link";

import type { PlanPublicView } from "@ampm/core";
import { cn } from "@ampm/ui/styles";

import { ENQUIRY_HREF, GlassCard, SectionHeading, standaloneLinkStyles } from "@/components/site";

import { PLANS_HEADING_ID } from "./how-it-works-ids";
import { BODY_TEXT, LARGE_PANEL_RADIUS } from "./how-it-works.styles";
import { PlanCard } from "./plan-card";

/** No plan on sale, or the catalogue could not be read: plans are on request (PUB-07 states). */
function PlansOnRequest() {
  return (
    <GlassCard padding="none" className={cn("gap-4 p-6 md:p-10", LARGE_PANEL_RADIUS)}>
      <p className={BODY_TEXT}>
        Plans on request. Tell us about your wedding and we will send you the plans and their fees.
      </p>
      <Link href={ENQUIRY_HREF} className={standaloneLinkStyles}>
        Ask about plans
      </Link>
    </GlassCard>
  );
}

export interface PlansSectionProps {
  /** The plans on sale, cheapest first, read when the page renders; null when the API could not say. */
  readonly plans: readonly PlanPublicView[] | null;
}

/**
 * The plans on sale (PUB-07, TW-92): a card each, from the public catalogue, so a plan the Super Admin
 * publishes or retires shows here without a deploy. Buying happens in the portal after AMPM activates
 * the account (W-15), so the page carries no checkout.
 */
export function PlansSection({ plans }: PlansSectionProps) {
  return (
    <section aria-labelledby={PLANS_HEADING_ID} className="flex flex-col gap-5 md:gap-8">
      <SectionHeading id={PLANS_HEADING_ID} emphasis="today." className="px-1.5 md:px-0">
        Plans you can buy
      </SectionHeading>
      {plans && plans.length > 0 ? (
        <ul className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-5 xl:grid-cols-3">
          {plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </ul>
      ) : (
        <PlansOnRequest />
      )}
    </section>
  );
}
