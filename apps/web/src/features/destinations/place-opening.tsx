import type { ReactNode } from "react";

import { cn, textStyles, type PhotoFrame, type PhotoName } from "@ampm/ui/styles";

import { PhotoOpening, SectionHeading } from "@/components/site";

export interface PlaceOpeningProps {
  readonly headingId: string;
  readonly title: string;
  readonly lead: string | null;
  readonly photo: PhotoName;
  readonly frame?: PhotoFrame | undefined;
  /** The page's gold action, and any line before it. */
  readonly children: ReactNode;
}

/** How the destinations pages open (AsDestinations, AsDest): the name on the place's photograph, its line and the one action. */
export function PlaceOpening({
  headingId,
  title,
  lead,
  photo,
  frame,
  children,
}: PlaceOpeningProps) {
  return (
    <PhotoOpening
      photo={photo}
      frame={frame}
      headingId={headingId}
      heading={
        <SectionHeading as="h1" id={headingId} className="lg:max-w-2xl">
          {title}
        </SectionHeading>
      }
    >
      {lead ? <p className={cn(textStyles({ tone: "body" }), "text-lg")}>{lead}</p> : null}
      {children}
    </PhotoOpening>
  );
}
