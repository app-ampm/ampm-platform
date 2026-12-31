import { cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink, HOTEL_CONSULTANCY_HREF, SectionHeading, SplitBand } from "@/components/site";

import { HOME_COPY, PROPERTY_QUESTIONS } from "./home-content";
import { PROPERTY_HEADING_ID } from "./home-ids";

/** What the hotel consultancy is: the dossier at one side, and at the other what it looks into. */
export function PropertySection() {
  return (
    <SplitBand photo="book" ground="paper" labelledBy={PROPERTY_HEADING_ID}>
      <SectionHeading id={PROPERTY_HEADING_ID}>{HOME_COPY.propertyTitle}</SectionHeading>
      <p className={cn(textStyles({ tone: "body" }), "max-w-lg")}>{HOME_COPY.propertyText}</p>
      <ul className="border-t border-subtle">
        {PROPERTY_QUESTIONS.map(([question, covers]) => (
          <li
            key={question}
            className="flex flex-col gap-0.5 border-b border-subtle py-3.5 md:flex-row md:items-baseline md:justify-between md:gap-4"
          >
            <span className={cn(textStyles({ weight: "semibold" }), "text-md lg:text-md")}>
              {question}
            </span>
            <span className={cn(textStyles({ tone: "muted" }), "text-md md:text-right lg:text-md")}>
              {covers}
            </span>
          </li>
        ))}
      </ul>
      <ButtonLink href={HOTEL_CONSULTANCY_HREF} variant="ink" size="lg" className="self-start">
        {HOME_COPY.exploreConsultancy}
      </ButtonLink>
    </SplitBand>
  );
}
