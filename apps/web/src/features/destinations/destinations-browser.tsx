"use client";

import { useState, type ReactNode } from "react";

import { Band } from "@/components/site/band";
import { TopicPills } from "@/components/site/topic-pills";

import { DESTINATIONS_COPY as COPY, inRegion, type RegionFilter } from "./destinations-content";
import { PLACES_HEADING_ID } from "./destinations-ids";

/** One place the server drew, with the region the filter sorts it by. */
export interface DestinationItem {
  readonly key: string;
  /** The region the team entered, or null: then it shows under All only. */
  readonly region: string | null;
  /** Whether the team has written its line: such a place is the large one, since half a page needs words. */
  readonly isDescribed: boolean;
  /** As the large one. */
  readonly first: ReactNode;
  /** As one of the others. */
  readonly tile: ReactNode;
}

export interface DestinationsBrowserProps {
  /** Every public destination, in name order (`destinationItems`). */
  readonly items: readonly DestinationItem[];
  /** The filter's regions, in order (`regionsOf`); with fewer than two the filter is left out. */
  readonly regions: readonly string[];
}

/** Two or three beside each other, the last row's as wide as they need to be, so that no row ends in a hole. */
const TILE = "w-full md:w-auto md:shrink-0 md:grow md:basis-1/2 lg:basis-1/3";

/**
 * Every place, one of them large, with the region pills over them. Only the filter's state lives on the client; the
 * pictures come rendered from the server. A hidden status line reads out how many the filter left.
 */
export function DestinationsBrowser({ items, regions }: DestinationsBrowserProps) {
  const [filter, setFilter] = useState<RegionFilter>("all");
  const shown = inRegion(items, filter);
  const first = shown.find((item) => item.isDescribed) ?? shown[0];
  const others = shown.filter((item) => item !== first);
  const options = [
    { value: "all", label: COPY.all },
    ...regions.map((region) => ({ value: region, label: region })),
  ];
  return (
    <section aria-labelledby={PLACES_HEADING_ID}>
      <h2 id={PLACES_HEADING_ID} className="sr-only">
        {COPY.placesLabel}
      </h2>
      {regions.length > 1 ? (
        <Band className="py-6 md:py-7 xl:py-7">
          <TopicPills
            label={COPY.filterLabel}
            options={options}
            value={filter}
            onChange={setFilter}
          />
        </Band>
      ) : null}
      <p role="status" className="sr-only">
        {COPY.shown(shown.length, filter)}
      </p>
      {first?.first}
      <ul className="flex flex-col md:flex-row md:flex-wrap">
        {others.map(({ key, tile }) => (
          <li key={key} className={TILE}>
            {tile}
          </li>
        ))}
      </ul>
    </section>
  );
}
