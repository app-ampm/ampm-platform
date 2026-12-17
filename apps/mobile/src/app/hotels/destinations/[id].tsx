import { useLocalSearchParams } from "expo-router";

import { DestinationHotelsScreen } from "@/features/hotels/destination-hotels-screen";

/** The first of a repeated query param: expo-router returns string | string[] for any of them. */
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function DestinationRoute() {
  const { id, name, tab } = useLocalSearchParams<{
    id: string;
    name?: string | string[];
    tab?: string | string[];
  }>();
  return (
    <DestinationHotelsScreen
      destinationId={id}
      destinationName={first(name)}
      initialTab={first(tab) === "hotels" ? "hotels" : "about"}
    />
  );
}
