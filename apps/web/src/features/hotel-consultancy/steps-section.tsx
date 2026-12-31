import { cn, textStyles } from "@ampm/ui/styles";

import { Band, SectionHeading } from "@/components/site";

import { HOTEL_CONSULTANCY_COPY as COPY, STEPS } from "./hotel-consultancy-content";
import { STEPS_HEADING_ID } from "./hotel-consultancy-ids";

/** The five steps along one line: a dot each, across at a desk and down on a phone. */
export function StepsSection() {
  return (
    <Band ground="gold" labelledBy={STEPS_HEADING_ID} className="gap-9 md:gap-14 xl:py-21">
      <SectionHeading id={STEPS_HEADING_ID}>{COPY.stepsTitle}</SectionHeading>
      <ol className="flex flex-col lg:grid lg:grid-cols-5">
        {STEPS.map(({ title, text }) => (
          <li
            key={title}
            className="relative flex flex-col gap-1.5 border-l border-current pb-7 pl-6 last:pb-0 lg:border-l-0 lg:border-t lg:pb-0 lg:pl-0 lg:pr-4 lg:pt-5"
          >
            {/* Absolute: the dot stands on the line, at the step's beginning. */}
            <span
              aria-hidden
              className="absolute -left-1.5 top-3 size-3 rounded-full bg-current lg:-top-1.5 lg:left-0"
            />
            <h3 className={cn(textStyles({ variant: "heading" }), "text-3xl xl:text-4xl")}>
              {title}
            </h3>
            <p className={cn(textStyles(), "text-md lg:text-md")}>{text}</p>
          </li>
        ))}
      </ol>
    </Band>
  );
}
