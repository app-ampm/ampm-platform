import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { Band, SectionHeading, type BandGround } from "@/components/site";

import type { VersePart } from "./ampmverse-content";

export interface VersePartBandProps {
  readonly part: VersePart;
  readonly ground: BandGround;
  /** The picture's side at a desk; on a phone it stands under the words. */
  readonly pictureSide: "left" | "right";
  readonly children: ReactNode;
}

/** One thing a family does in the platform: the word, what is true of it, and a picture of the page. */
export function VersePartBand({ part, ground, pictureSide, children }: VersePartBandProps) {
  const headingId = `verse-${part.title.toLowerCase()}`;
  return (
    <Band
      ground={ground}
      labelledBy={headingId}
      className={cn(
        "gap-9 md:gap-12 lg:items-center lg:gap-18 xl:py-24",
        pictureSide === "left" ? "lg:flex-row-reverse" : "lg:flex-row",
      )}
    >
      <div className="flex flex-col gap-3 lg:w-5/12 xl:w-1/3">
        <SectionHeading id={headingId} size="page" className="mb-2">
          {part.title}
        </SectionHeading>
        <p className={cn(textStyles({ weight: "semibold" }), "text-lg lg:text-lg")}>{part.claim}</p>
        <p className={cn(textStyles({ tone: "body" }), "max-w-md")}>{part.text}</p>
      </div>
      <div className="lg:min-w-0 lg:flex-1">{children}</div>
    </Band>
  );
}
