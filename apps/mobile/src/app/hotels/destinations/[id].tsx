import { Redirect, useLocalSearchParams } from "expo-router";

import { DestinationScreen } from "@/features/hotels/destination-screen";
import { firstParam } from "@/navigation/params";

export default function DestinationRoute() {
  const { id, name, tab } = useLocalSearchParams<{
    id: string;
    name?: string | string[];
    tab?: string | string[];
  }>();
  // An older link to a place's hotels: the search shows them now.
  if (firstParam(tab) === "hotels")
    return <Redirect href={{ pathname: "/hotels", params: { destinationId: id } }} />;
  return <DestinationScreen destinationId={id} destinationName={firstParam(name)} />;
}
