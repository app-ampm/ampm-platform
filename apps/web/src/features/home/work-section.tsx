import Link from "next/link";

import { cn, textStyles } from "@ampm/ui/styles";

import { OUR_WORK_HREF, PhotoBand, SectionHeading, capsLinkStyles } from "@/components/site";

import { HOME_COPY } from "./home-content";
import { WORK_HEADING_ID } from "./home-ids";

/** The weddings AMPM ran, once one is on /our-work: a photograph, what a case study says, and the way to them. */
export function WorkSection() {
  return (
    <PhotoBand photo="mandap" labelledBy={WORK_HEADING_ID} className="lg:min-h-160">
      <SectionHeading id={WORK_HEADING_ID} className="max-w-3xl xl:text-6.5xl">
        {HOME_COPY.workTitle}
      </SectionHeading>
      <div className="flex max-w-sm flex-col gap-4.5">
        <p className={cn(textStyles({ tone: "body" }))}>{HOME_COPY.workText}</p>
        <Link href={OUR_WORK_HREF} className={capsLinkStyles}>
          {HOME_COPY.exploreWork}
        </Link>
      </div>
    </PhotoBand>
  );
}
