import type { PlanPublicView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink, ENQUIRY_HREF, SectionHeading } from "@/components/site";

import { PLANS_HEADING_ID } from "./how-it-works-ids";
import { PlanCard } from "./plan-card";

/** No plan on sale, or the catalogue could not be read: plans are on request (PUB-07 states). */
function PlansOnRequest() {
  return (
    <div className="flex flex-col items-start gap-5 rounded-xl bg-surface-elevated p-5 md:rounded-2xl md:p-8">
      <p className={cn(textStyles(), "max-w-xl md:text-lg")}>
        Plans on request. Tell us about your wedding and we will send you the plans and their fees.
      </p>
      <ButtonLink href={ENQUIRY_HREF}>Ask about plans</ButtonLink>
    </div>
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
    <section aria-labelledby={PLANS_HEADING_ID} className="flex flex-col gap-6 md:gap-10">
      <SectionHeading id={PLANS_HEADING_ID}>Plans you can buy today</SectionHeading>
      {plans && plans.length > 0 ? (
        <ul className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-6 xl:grid-cols-3">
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
