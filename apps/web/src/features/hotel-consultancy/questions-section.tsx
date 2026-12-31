import { cn, textStyles } from "@ampm/ui/styles";

import { Band, SectionHeading } from "@/components/site";

import { HOTEL_CONSULTANCY_COPY as COPY, PROPERTY_QUESTIONS } from "./hotel-consultancy-content";
import { QUESTIONS_HEADING_ID } from "./hotel-consultancy-ids";

/** The five questions a family asks, each with the part of the service that answers it. */
export function QuestionsSection() {
  return (
    <Band ground="paper" labelledBy={QUESTIONS_HEADING_ID} className="gap-9 md:gap-14">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:gap-12">
        <SectionHeading id={QUESTIONS_HEADING_ID} className="lg:w-7/12">
          {COPY.questionsTitle}
        </SectionHeading>
        <p className={cn(textStyles({ tone: "body" }), "max-w-xl text-lg lg:flex-1 lg:text-lg")}>
          {COPY.questionsText}
        </p>
      </div>
      <ol className="border-b border-subtle">
        {PROPERTY_QUESTIONS.map(({ question, service, text }) => (
          <li
            key={question}
            className="flex flex-col gap-2.5 border-t border-subtle py-6 lg:flex-row lg:items-baseline lg:gap-12 lg:py-7.5"
          >
            <h3 className={cn(textStyles({ variant: "title" }), "text-3xl lg:w-7/12 xl:text-5xl")}>
              {question}
            </h3>
            <p className="flex flex-col gap-0.5 lg:flex-1">
              <strong className={textStyles({ weight: "bold" })}>{service}</strong>
              <span className={cn(textStyles({ tone: "body" }), "text-md lg:text-md")}>{text}</span>
            </p>
          </li>
        ))}
      </ol>
    </Band>
  );
}
