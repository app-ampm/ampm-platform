import { textStyles } from "@ampm/ui/styles";

import { Band, GroundPlan, SectionHeading } from "@/components/site";

import { HOTEL_CONSULTANCY_COPY as COPY, PLAN_ROOMS } from "./hotel-consultancy-content";
import { PLAN_HEADING_ID } from "./hotel-consultancy-ids";

/** An example of what the service works out: four functions in the venues of one hotel, with how full each would be. */
export function PlanSection() {
  return (
    <Band
      labelledBy={PLAN_HEADING_ID}
      className="flex-col-reverse gap-9 lg:flex-row-reverse lg:items-center lg:gap-18"
    >
      <div className="flex flex-col gap-5.5 lg:w-1/3">
        <SectionHeading id={PLAN_HEADING_ID}>{COPY.planTitle}</SectionHeading>
        <p className={textStyles({ tone: "body" })}>{COPY.planText}</p>
      </div>
      <figure className="flex min-w-0 flex-col gap-3 lg:flex-1">
        <GroundPlan label={COPY.planLabel} rooms={PLAN_ROOMS} className="text-accent" />
        <figcaption className={textStyles({ variant: "bodySmall", tone: "muted" })}>
          {COPY.planNote}
        </figcaption>
      </figure>
    </Band>
  );
}
