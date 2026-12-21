"use client";

import { useState } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { Band } from "@/components/site/band";
import { SectionHeading } from "@/components/site/section-heading";

import { DestinationGrid, type DestinationItem } from "./destination-grid";
import {
  DESTINATIONS_COPY,
  inRegion,
  type RegionFilter as RegionFilterValue,
} from "./destinations-content";
import { PLACES_HEADING_ID } from "./destinations-ids";
import { RegionFilter } from "./region-filter";

export interface DestinationsBrowserProps {
  /** Every public destination's card, in name order (`destinationItems`). */
  readonly items: readonly DestinationItem[];
  /** The filter's regions, in order (`regionsOf`); with fewer than two the filter is left out. */
  readonly regions: readonly string[];
}

/**
 * Every destination on a paper band, with the region pills that filter them. Only the filter's state
 * lives on the client; the cards come rendered from the server. A hidden status line reads out how many
 * the filter left.
 */
export function DestinationsBrowser({ items, regions }: DestinationsBrowserProps) {
  const [filter, setFilter] = useState<RegionFilterValue>("all");
  const shown = inRegion(items, filter);
  return (
    <Band ground="paper" labelledBy={PLACES_HEADING_ID} className="gap-6 md:gap-11">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <SectionHeading id={PLACES_HEADING_ID} className="lg:max-w-lg">
          {DESTINATIONS_COPY.count(items.length)}
        </SectionHeading>
        {regions.length > 1 ? (
          <RegionFilter regions={regions} value={filter} onChange={setFilter} />
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {DESTINATIONS_COPY.shown(shown.length, filter)}
      </p>
      <DestinationGrid items={shown} />
      <p className={cn(textStyles({ tone: "muted", weight: "semibold" }), "md:text-lg")}>
        {DESTINATIONS_COPY.note}
      </p>
    </Band>
  );
}
