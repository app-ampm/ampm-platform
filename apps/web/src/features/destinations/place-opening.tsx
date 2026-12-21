import type { ReactNode } from "react";

import { cn, textStyles, type SceneName } from "@ampm/ui/styles";

import { ArchImage, Band, SITE_COPY, SectionHeading } from "@/components/site";

export interface PlaceOpeningProps {
  readonly headingId: string;
  readonly title: string;
  readonly lead: string | null;
  /** The drawing in the arch, and the place it draws for its spoken name; without one it is decoration. */
  readonly scene: SceneName;
  readonly place?: string | undefined;
  /** The page's gold action, and any line before it. */
  readonly children: ReactNode;
}

/**
 * How the destinations pages open: the name in the largest type with its line and the one action, beside
 * the place in a gold-edged arch, which on a phone comes first.
 */
export function PlaceOpening({
  headingId,
  title,
  lead,
  scene,
  place,
  children,
}: PlaceOpeningProps) {
  return (
    <Band
      labelledBy={headingId}
      className="gap-6.5 pt-2 md:flex-row-reverse md:items-center md:justify-between md:gap-12 md:pt-10 xl:pt-10"
    >
      <ArchImage
        name={scene}
        width={440}
        height={500}
        edge="gold"
        label={place ? SITE_COPY.illustration(place) : undefined}
        className="h-auto w-full max-w-md md:w-2/5"
      />
      <div className="flex flex-col items-start gap-4.5 md:flex-1 md:gap-6">
        <SectionHeading as="h1" id={headingId} className="text-5.5xl">
          {title}
        </SectionHeading>
        {lead ? (
          <p className={cn(textStyles({ tone: "body" }), "text-lg md:max-w-xl md:text-xl")}>
            {lead}
          </p>
        ) : null}
        {children}
      </div>
    </Band>
  );
}
