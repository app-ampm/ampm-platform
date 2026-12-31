import type { PlanPublicView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { PhotoOpening, SectionHeading } from "@/components/site";

import { STAGE_PLANS } from "./how-it-works-content";
import { HOW_IT_WORKS_HEADING_ID } from "./how-it-works-ids";
import { planOfType } from "./plan-price";
import { StageBand } from "./stage-band";

export interface StagesSectionProps {
  /** The plans on sale, read when the page renders; null when the API could not say. */
  readonly plans: readonly PlanPublicView[] | null;
}

/**
 * The page's opening and the three stages under it, each a band of its own. The heading names
 * both, so the stages' list is labelled "Three stages. Pay for the one you need."
 */
export function StagesSection({ plans }: StagesSectionProps) {
  return (
    <>
      <PhotoOpening
        photo="pavilion"
        frame={{ left: 40, top: 56 }}
        headingId={HOW_IT_WORKS_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={HOW_IT_WORKS_HEADING_ID} className="lg:max-w-2xl">
            Three stages. Pay for the one you need.
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg")}>
          Hotel discovery is a subscription on its own. Assistance and complete management come
          after, only if you want them.
        </p>
      </PhotoOpening>
      <ol aria-labelledby={HOW_IT_WORKS_HEADING_ID} className="flex flex-col">
        {STAGE_PLANS.map((stage, index) => (
          <StageBand
            key={stage.number}
            stage={stage}
            plan={stage.planType ? planOfType(plans, stage.planType) : null}
            isPhotoLast={index % 2 === 1}
          />
        ))}
      </ol>
    </>
  );
}
