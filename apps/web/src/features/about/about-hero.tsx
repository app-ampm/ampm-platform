import { cn, textStyles } from "@ampm/ui/styles";

import { Band, PhotoOpening, SectionHeading } from "@/components/site";

import { ABOUT_COPY } from "./about-content";
import { ABOUT_HEADING_ID } from "./about-ids";

const FRAME = { left: 50, top: 58 } as const;

/** The opening of the about page (AsAbout): the heading and AMPM's story on the photograph, then the rest of it. */
export function AboutHero() {
  const [first, ...rest] = ABOUT_COPY.story;
  return (
    <>
      <PhotoOpening
        photo="pavilion"
        frame={FRAME}
        headingId={ABOUT_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={ABOUT_HEADING_ID} className="lg:max-w-2xl">
            {ABOUT_COPY.title}
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg")}>{first}</p>
      </PhotoOpening>
      <Band className="gap-4.5">
        {rest.map((paragraph) => (
          <p
            key={paragraph}
            className={cn(textStyles({ tone: "body" }), "max-w-3xl text-lg md:text-xl")}
          >
            {paragraph}
          </p>
        ))}
      </Band>
    </>
  );
}
