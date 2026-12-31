import Link from "next/link";

import type { PublicDestinationCard } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink, Photo, SectionHeading, SplitBand, placePhoto } from "@/components/site";

import { DESTINATIONS_COPY as COPY, destinationHref } from "./destinations-content";
import type { DestinationItem } from "./destinations-browser";

type Place = Pick<PublicDestinationCard, "slug" | "name" | "description">;

/** The first place on the page: half the width for its photograph, and its words on ivory. */
function FirstPlace({ slug, name, description }: Place) {
  const headingId = `place-${slug}`;
  return (
    <SplitBand photo={placePhoto(name)} ground="paper" labelledBy={headingId} className="gap-5.5">
      <SectionHeading as="h2" size="page" id={headingId}>
        {name}
      </SectionHeading>
      {description ? (
        <p className={cn(textStyles({ tone: "body" }), "max-w-lg text-lg lg:text-lg")}>
          {description}
        </p>
      ) : null}
      <ButtonLink href={destinationHref(slug)} variant="ink" size="lg" className="self-start">
        {COPY.see(name)}
      </ButtonLink>
    </SplitBand>
  );
}

/** Any other place: a tall photograph with its name and line at the foot. The whole of it opens the place's page. */
function PlaceTile({ slug, name, description }: Place) {
  return (
    <Link
      href={destinationHref(slug)}
      className={cn(
        "group on-night relative flex h-96 items-end overflow-hidden p-5 text-primary md:h-120 md:p-9 xl:h-150",
        // Inside the picture: the tiles touch, so a ring outside would lie under the next one.
        "web:outline-none web:focus-visible:shadow-halo-inside",
      )}
    >
      {/* Absolute: the photograph lies behind the words. */}
      <Photo
        name={placePhoto(name)}
        fade="card"
        sizes="(min-width: 1024px) 34vw, (min-width: 768px) 50vw, 150vw"
        className="absolute inset-0"
      />
      <span className="relative flex flex-col gap-2">
        <span
          className={cn(
            textStyles({ variant: "title" }),
            "text-5xl decoration-1 underline-offset-8 group-hover:underline xl:text-6xl",
          )}
        >
          {name}
        </span>
        {description ? (
          <span className={cn(textStyles({ tone: "body" }), "max-w-sm")}>{description}</span>
        ) : null}
      </span>
    </Link>
  );
}

/**
 * Every place drawn both ways, on the server: the browser only chooses which stands first when a region is chosen.
 *
 *   <DestinationsBrowser items={destinationItems(destinations)} regions={regionsOf(destinations)} />
 */
export function destinationItems(
  destinations: readonly PublicDestinationCard[],
): readonly DestinationItem[] {
  return destinations.map((place) => ({
    key: place.slug,
    region: place.region,
    isDescribed: place.description !== null,
    first: <FirstPlace {...place} />,
    tile: <PlaceTile {...place} />,
  }));
}
