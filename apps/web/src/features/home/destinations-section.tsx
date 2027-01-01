import Link from "next/link";

import type { PublicDestinationCard } from "@ampm/core";
import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";

import {
  Band,
  DESTINATIONS_HREF,
  Photo,
  SectionHeading,
  capsLinkStyles,
  placePhoto,
} from "@/components/site";
import { destinationHref } from "@/features/destinations/destinations-content";

import { HOME_COPY, HOME_DESTINATION_COUNT } from "./home-content";
import { DESTINATIONS_HEADING_ID } from "./home-ids";

/** How the row is shared at a desk, by how many places there are: it is always full, and the first is the widest. */
const ROWS: Readonly<Record<number, { readonly row: string; readonly first: string }>> = {
  1: { row: "lg:grid-cols-1", first: "" },
  2: { row: "lg:grid-cols-5", first: "lg:col-span-3" },
  3: { row: "lg:grid-cols-4", first: "lg:col-span-2" },
  4: { row: "lg:grid-cols-5", first: "lg:col-span-2" },
};
/** The second of two is wider than one of three or four. */
const SECOND_OF_TWO = "lg:col-span-2";

/** Its name over the photograph's foot, larger on the widest. */
function PlaceName({ name, isFirst }: { readonly name: string; readonly isFirst: boolean }) {
  return (
    <span
      className={cn(
        textStyles({ variant: "heading" }),
        "relative text-2xl decoration-1 underline-offset-8 group-hover:underline md:text-4xl",
        isFirst && "text-4xl md:text-5xl",
      )}
    >
      {name}
    </span>
  );
}

/**
 * One place: its photograph with its name on the dark foot. The first is wider than the rest. On a phone those stand side
 * by side while a name fits in each, so in large text they take a line each.
 */
function PlaceTile({
  place,
  isFirst,
  span,
}: {
  readonly place: PublicDestinationCard;
  readonly isFirst: boolean;
  /** The columns it takes at a desk. */
  readonly span: string;
}) {
  return (
    <li
      className={cn(
        "on-night h-72 md:h-96 lg:h-120",
        isFirst ? "basis-full" : "min-w-20 flex-1",
        span,
      )}
    >
      <Link
        href={destinationHref(place.slug)}
        className={cn(
          "group relative flex h-full items-end overflow-hidden rounded-xs p-4 text-primary md:p-6",
          focusRingStyles,
        )}
      >
        {/* Absolute: the photograph lies behind the name. */}
        <Photo
          name={placePhoto(place.name)}
          fade="card"
          sizes={isFirst ? "(min-width: 1024px) 45vw, 100vw" : "(min-width: 1024px) 22vw, 60vw"}
          className="absolute inset-0"
        />
        <PlaceName name={place.name} isFirst={isFirst} />
      </Link>
    </li>
  );
}

/**
 * Where AMPM plans: the first four destinations the team marks public (D-241), with the way to all of them. Left out
 * while there are none, or while the API cannot say.
 */
export function DestinationsSection({
  destinations,
}: {
  readonly destinations: readonly PublicDestinationCard[] | null;
}) {
  if (!destinations || destinations.length === 0) return null;
  const shown = destinations.slice(0, HOME_DESTINATION_COUNT);
  const { row = "", first = "" } = ROWS[shown.length] ?? {};
  const others = shown.length === 2 ? SECOND_OF_TWO : "";
  return (
    <Band labelledBy={DESTINATIONS_HEADING_ID} className="gap-6 pt-0 md:gap-10 md:pt-0 xl:pt-0">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <SectionHeading id={DESTINATIONS_HEADING_ID} className="lg:max-w-2xl">
          {HOME_COPY.destinationsTitle}
        </SectionHeading>
        <Link href={DESTINATIONS_HREF} className={capsLinkStyles}>
          {HOME_COPY.exploreDestinations}
        </Link>
      </div>
      <ul className={cn("flex flex-wrap gap-2 md:gap-3 lg:grid", row)}>
        {shown.map((place, index) => (
          <PlaceTile
            key={place.slug}
            place={place}
            isFirst={index === 0}
            span={index === 0 ? first : others}
          />
        ))}
      </ul>
    </Band>
  );
}
