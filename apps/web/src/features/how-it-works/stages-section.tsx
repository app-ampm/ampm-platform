import type { PlanPublicView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { Band, SectionHeading } from "@/components/site";

import { STAGE_PLANS } from "./how-it-works-content";
import { HOW_IT_WORKS_HEADING_ID } from "./how-it-works-ids";
import { planOfType } from "./plan-price";
import { StageBand } from "./stage-band";

export interface StagesSectionProps {
  /** The plans on sale, read when the page renders; null when the API could not say. */
  readonly plans: readonly PlanPublicView[] | null;
}

/**
 * The page's opening and the three stages under it, each a band in its own colour. The heading names
 * both, so the stages' list is labelled "Three stages. Pay for the one you need."
 */
export function StagesSection({ plans }: StagesSectionProps) {
  return (
    <>
      <Band
        labelledBy={HOW_IT_WORKS_HEADING_ID}
        className="gap-4 pt-5 md:gap-6 md:pt-12 xl:pb-20 xl:pt-12"
      >
        <SectionHeading as="h1" id={HOW_IT_WORKS_HEADING_ID} className="max-w-5xl">
          Three stages. Pay for the one you need.
        </SectionHeading>
        <p className={cn(textStyles({ tone: "body" }), "text-lg md:max-w-2xl md:text-xl")}>
          Hotel discovery is a subscription on its own. Assistance and complete management come
          after, only if you want them.
        </p>
      </Band>
      <ol aria-labelledby={HOW_IT_WORKS_HEADING_ID} className="flex flex-col">
        {STAGE_PLANS.map((stage, index) => (
          <StageBand
            key={stage.number}
            stage={stage}
            plan={stage.planType ? planOfType(plans, stage.planType) : null}
            isArchLast={index % 2 === 1}
          />
        ))}
      </ol>
    </>
  );
}
