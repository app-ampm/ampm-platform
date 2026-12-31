import { cn, textStyles } from "@ampm/ui/styles";

import { formPanelStyles } from "../form-card.styles";
import { SECTIONS_COPY } from "../sections-copy";
import type { VenuePlan } from "./venue-plan";

const COPY = SECTIONS_COPY.plans;

/** More than two stand in pairs: a hotel with a dozen venues still finds its next step near. */
const SIDE_BY_SIDE = "grid grid-cols-2 items-end gap-x-5 gap-y-6";

/** The venue's outline in gold, solid indoors and dashed where its sides are open; its words say the same. */
function PlanDrawing({ plan }: { readonly plan: VenuePlan }) {
  return (
    <div className="w-full max-w-72">
      <svg
        aria-hidden
        viewBox={`0 0 ${plan.long} ${plan.short}`}
        style={{ width: `${plan.share * 100}%` }}
        className="block overflow-visible text-accent"
      >
        <rect
          width={plan.long}
          height={plan.short}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeDasharray={plan.isOpen ? "8 5" : undefined}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

/**
 * "How families will see it" (AHotelVenue): each venue drawn from the length and width typed on this page,
 * all at one scale, with its name and its measures under it. Nothing is drawn that was not measured.
 *
 *   {plans.length > 0 ? <VenuePlans plans={plans} /> : null}
 */
export function VenuePlans({ plans }: { readonly plans: readonly VenuePlan[] }) {
  return (
    <section aria-labelledby="hf-venue-plans" className={cn(formPanelStyles, "gap-5")}>
      <h2 id="hf-venue-plans" className={textStyles({ variant: "heading" })}>
        {COPY.heading}
      </h2>
      <ul className={plans.length > 2 ? SIDE_BY_SIDE : "flex flex-col gap-6"}>
        {plans.map((plan) => (
          <li key={plan.key} className="flex min-w-0 flex-col gap-2.5">
            <PlanDrawing plan={plan} />
            <p className={cn(textStyles({ variant: "bodySmall", tone: "body" }), "break-words")}>
              <span className={textStyles({ variant: "label", tone: "primary" })}>{plan.name}</span>
              {` ${plan.words}`}
            </p>
          </li>
        ))}
      </ul>
      <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{COPY.caption}</p>
    </section>
  );
}
