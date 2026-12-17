import { useRouter } from "expo-router";
import { useState } from "react";

import { useDestination, useHotels } from "@ampm/api-client";
import { Screen, ScreenHeader, SegmentedControl, Stack } from "@ampm/ui";

import { DestinationAbout } from "./destination-about";
import { HotelResults } from "./hotel-results";

/** CP-03's two tabs (T2): the destination's About, and its hotels. */
export type DestinationTab = "about" | "hotels";

const TABS: readonly { value: DestinationTab; label: string }[] = [
  { value: "about", label: "About" },
  { value: "hotels", label: "Hotels" },
];

export interface DestinationHotelsScreenProps {
  readonly destinationId: string;
  /** The destination's name for the header, passed from the browse card; a deep link may omit it. */
  readonly destinationName?: string | undefined;
  /** The tab it opens on: About unless a link asks for the hotels. */
  readonly initialTab?: DestinationTab | undefined;
}

/** The destination's hotels: the discovery results scoped to it, two per row from 1024 as the search. */
function DestinationHotels({ destinationId }: { readonly destinationId: string }) {
  const router = useRouter();
  const hotels = useHotels({ destinationId });
  return (
    <HotelResults
      hotels={hotels}
      onOpen={(id) => router.push({ pathname: "/hotels/[id]", params: { id } })}
    />
  );
}

/**
 * One destination (CP-03, feature 9.4b, W5 slice 5b): its About (description, when to go, getting there)
 * and its hotels, as two tabs under its name and region, on D5's split width. The hotels reuse the
 * shared results list with its loading, empty, error and offline states.
 */
export function DestinationHotelsScreen({
  destinationId,
  destinationName,
  initialTab = "about",
}: DestinationHotelsScreenProps) {
  const router = useRouter();
  const about = useDestination(destinationId);
  const [tab, setTab] = useState<DestinationTab>(initialTab);
  const place = about.data ? [about.data.region, about.data.state].filter(Boolean).join(", ") : "";
  return (
    <Screen
      glow="top"
      width="split"
      header={
        <ScreenHeader
          eyebrow={place || "Destination"}
          title={about.data?.name ?? destinationName ?? "Hotels"}
          onBack={() => router.back()}
        />
      }
    >
      <Stack gap={4}>
        <SegmentedControl
          variant="underline"
          options={TABS}
          value={tab}
          onChange={(next) => setTab(next === "hotels" ? "hotels" : "about")}
          accessibilityLabel="Destination sections"
          testID="destination-tabs"
        />
        {tab === "about" ? (
          <DestinationAbout about={about} />
        ) : (
          <DestinationHotels destinationId={destinationId} />
        )}
      </Stack>
    </Screen>
  );
}
