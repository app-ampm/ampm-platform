import Link from "next/link";

import { billingTypeLabel, entitlementModuleLabel, type PlanPublicView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { GlassCard, REFUNDS_HREF, TERMS_HREF, standaloneLinkStyles } from "@/components/site";

import { BODY_TEXT, LIST_TEXT, panelEyebrowStyles } from "./how-it-works.styles";
import { planPriceText } from "./plan-price";

/** How the plan is billed and for how long ("One-time · 30 days from payment"). */
export function planTermLine(plan: Pick<PlanPublicView, "billingType" | "termDays">): string {
  const billing = billingTypeLabel(plan.billingType);
  return plan.termDays === null ? billing : `${billing} · ${plan.termDays} days from payment`;
}

/** What the plan includes, as a line each ("Support (read only)"). */
function inclusions(plan: PlanPublicView): string[] {
  return plan.modules.map(
    (item) =>
      `${entitlementModuleLabel(item.moduleKey)}${item.accessLevel === "read" ? " (read only)" : ""}`,
  );
}

/**
 * One plan on sale (PUB-07): its name, price, term and inclusions from `plan_modules`, and the terms
 * version a client accepts, linked to the terms, and the no-refund rule linked to the refund page (Q3). No checkout here (W-15): a client buys in the portal
 * once AMPM has activated them.
 */
export function PlanCard({ plan }: { readonly plan: PlanPublicView }) {
  return (
    <GlassCard as="li" padding="none" className="gap-4 p-6 md:p-8">
      <h3 className={cn(textStyles({ variant: "title" }), "text-2xl md:text-3xl")}>{plan.name}</h3>
      <p className={cn(textStyles({ variant: "data", tone: "primary" }), "text-xl md:text-2xl")}>
        {planPriceText(plan)}
      </p>
      <p className={BODY_TEXT}>{planTermLine(plan)}</p>
      <h4 className={panelEyebrowStyles("glass")}>Included</h4>
      <ul className="flex flex-col gap-2.5">
        {inclusions(plan).map((line) => (
          <li key={line} className={LIST_TEXT}>
            {line}
          </li>
        ))}
      </ul>
      {plan.termsVersion ? (
        <Link href={TERMS_HREF} className={standaloneLinkStyles}>
          Terms, version {plan.termsVersion}
        </Link>
      ) : null}
      <Link href={REFUNDS_HREF} className={standaloneLinkStyles}>
        Non-refundable
      </Link>
    </GlassCard>
  );
}
