import Link from "next/link";

import { billingTypeLabel, entitlementModuleLabel, type PlanPublicView } from "@ampm/core";
import { cn, linkLabelStyles, linkStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { REFUNDS_HREF, TERMS_HREF } from "@/components/site";

import { planPriceText } from "./plan-price";
import { Price } from "./price";

/** How the plan is billed and for how long ("One-time, 30 days from payment"). */
export function planTermLine(plan: Pick<PlanPublicView, "billingType" | "termDays">): string {
  const billing = billingTypeLabel(plan.billingType);
  return plan.termDays === null ? billing : `${billing}, ${plan.termDays} days from payment`;
}

/** What the plan includes, as a line each ("Support (read only)"). */
function inclusions(plan: PlanPublicView): string[] {
  return plan.modules.map(
    (item) =>
      `${entitlementModuleLabel(item.moduleKey)}${item.accessLevel === "read" ? " (read only)" : ""}`,
  );
}

const SMALL_PRINT_LINK = cn(
  linkStyles({ variant: "standalone" }),
  linkLabelStyles({ variant: "standalone" }),
);

/** The terms version a client accepts, linked to the terms, and the no-refund rule (Q3). */
function PlanSmallPrint({ termsVersion }: Pick<PlanPublicView, "termsVersion">) {
  return (
    <div className="mt-auto flex flex-wrap gap-x-5">
      {termsVersion ? (
        <Link href={TERMS_HREF} className={SMALL_PRINT_LINK}>
          Terms, version {termsVersion}
        </Link>
      ) : null}
      <Link href={REFUNDS_HREF} className={SMALL_PRINT_LINK}>
        Non-refundable
      </Link>
    </div>
  );
}

/**
 * One plan on sale (PUB-07): its name, price, term, inclusions from `plan_modules` and small print, on a
 * cream card. No checkout here (W-15): a client buys in the portal once AMPM has activated them.
 */
export function PlanCard({ plan }: { readonly plan: PlanPublicView }) {
  return (
    <li className="flex flex-col gap-3.5 rounded-xl bg-surface-elevated p-5 md:rounded-2xl md:p-7.5">
      <h3 className={cn(textStyles({ variant: "heading" }), "md:text-3xl")}>{plan.name}</h3>
      <Price amount={planPriceText(plan)} />
      <p className={textStyles({ tone: "muted" })}>{planTermLine(plan)}</p>
      <h4 className={textStyles({ weight: "extrabold" })}>Included</h4>
      <ul className="flex flex-col gap-2">
        {inclusions(plan).map((line) => (
          <li key={line} className="flex items-start gap-3">
            <SiteIcon name="check" className="mt-0.5 size-5 shrink-0 text-accent" />
            <span className={textStyles({ weight: "semibold" })}>{line}</span>
          </li>
        ))}
      </ul>
      <PlanSmallPrint termsVersion={plan.termsVersion} />
    </li>
  );
}
