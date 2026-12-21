import Link from "next/link";

import type { PublicDestinationCard } from "@ampm/core";
import { cardStyles, cn, focusRingStyles, sceneFor, textStyles } from "@ampm/ui/styles";

import { PhotoPlaceholder } from "@/components/site";

import { DESTINATIONS_COPY, destinationHref } from "./destinations-content";

/**
 * One destination in the grid (W4): a glass card (radius 28, 10 inside) holding its drawing
 * and, under it, the name in Gilda with the region on its right and the first lines of what the place
 * gives a wedding. The whole card opens the destination's page.
 */
export function DestinationCard({ destination }: { readonly destination: PublicDestinationCard }) {
  return (
    <Link
      href={destinationHref(destination.slug)}
      aria-label={DESTINATIONS_COPY.open(destination.name)}
      className={cn(
        cardStyles({ padding: "none" }),
        focusRingStyles,
        "h-full gap-1 rounded-2xl p-2.5 transition-colors hover:border-brand/70 md:rounded-2xl",
      )}
    >
      <PhotoPlaceholder
        scene={sceneFor(destination.name)}
        place={destination.name}
        className="h-48 w-full rounded md:h-56"
      />
      <div className="flex flex-col gap-1.5 px-3.5 pb-3.5 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className={cn(textStyles({ variant: "heading" }), "md:text-3xl")}>
            {destination.name}
          </h2>
          {destination.region ? (
            <p className={textStyles({ variant: "eyebrow", tone: "muted" })}>
              {destination.region}
            </p>
          ) : null}
        </div>
        {destination.description ? (
          <p className={cn(textStyles({ variant: "bodySmall", tone: "body" }), "line-clamp-2")}>
            {destination.description}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
