import { cn, textStyles } from "@ampm/ui/styles";

import { ArchImage, Band, SectionHeading } from "@/components/site";

import { ABOUT_COPY } from "./about-content";
import { ABOUT_HEADING_ID } from "./about-ids";

/** The opening of the about page: the heading and AMPM's story beside the Ganga arch, first on a phone. */
export function AboutHero() {
  return (
    <Band
      labelledBy={ABOUT_HEADING_ID}
      className="gap-6.5 pt-2 md:flex-row-reverse md:items-center md:justify-between md:gap-12 md:pt-10 xl:gap-18 xl:pt-13"
    >
      <ArchImage
        name="ganga"
        width={350}
        height={410}
        edge="gold"
        className="h-auto w-full max-w-sm self-center md:w-64 lg:w-80 xl:w-auto"
      />
      <div className="flex flex-col gap-4.5 md:flex-1 md:gap-6">
        <SectionHeading as="h1" id={ABOUT_HEADING_ID}>
          {ABOUT_COPY.title}
        </SectionHeading>
        {ABOUT_COPY.story.map((paragraph) => (
          <p
            key={paragraph}
            className={cn(textStyles({ tone: "body" }), "text-lg md:max-w-xl md:text-xl")}
          >
            {paragraph}
          </p>
        ))}
      </div>
    </Band>
  );
}
