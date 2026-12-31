import Link from "next/link";

import type { PublicDestinationCard } from "@ampm/core";
import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";

import { Photo, placePhoto } from "@/components/site";

import { destinationHref } from "./destinations-content";

export interface DestinationCardProps {
  readonly destination: PublicDestinationCard;
  /** The destination this page is about: its card is deep peacock, and says so to a screen reader. */
  readonly isChosen?: boolean | undefined;
}

/** The name and its line. The name is underlined while the pointer is anywhere on the card. */
function CardWords({ name, description }: Pick<PublicDestinationCard, "name" | "description">) {
  return (
    <div className="flex flex-col gap-1 px-3.5 pb-3.5 pt-2.5 md:gap-1.5 md:px-6 md:pb-6 md:pt-4.5">
      <h3
        className={cn(
          textStyles({ variant: "heading" }),
          "decoration-2 underline-offset-4 group-hover:underline md:text-3xl xl:text-4xl",
        )}
      >
        {name}
      </h3>
      {description ? (
        <p
          className={cn(
            textStyles({ variant: "bodySmall", weight: "semibold" }),
            "line-clamp-2 md:text-base lg:text-base",
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A destination: its photograph, its name and a line on what the place gives a wedding. The whole card
 * opens the destination's page. It stands on a paper band, so the focus ring is the band's midnight one.
 */
export function DestinationCard({ destination, isChosen = false }: DestinationCardProps) {
  return (
    <Link
      href={destinationHref(destination.slug)}
      aria-current={isChosen ? "page" : undefined}
      className={cn(focusRingStyles, "group block h-full rounded-xl md:rounded-2xl")}
    >
      <article
        className={cn(
          isChosen ? "on-peacock bg-surface" : "bg-surface-elevated",
          "flex h-full flex-col overflow-hidden rounded-xl md:rounded-2xl",
        )}
      >
        <Photo
          name={placePhoto(destination.name)}
          sizes="(min-width: 1024px) 33vw, 100vw"
          className="h-32 w-full md:h-56 xl:h-72"
        />
        <CardWords name={destination.name} description={destination.description} />
      </article>
    </Link>
  );
}
