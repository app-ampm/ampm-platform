import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const HotelsScreen = clientScreen("HotelsScreen");

/** The number of guests a link asks for, when it is one. */
function guestCount(value: string | undefined): number | undefined {
  const count = Number(value);
  return Number.isInteger(count) && count > 0 ? count : undefined;
}

export default function HotelsRoute() {
  const params = useLocalSearchParams<{
    destinationId?: string | string[];
    guests?: string | string[];
  }>();
  const destinationId = firstParam(params.destinationId);
  const guests = guestCount(firstParam(params.guests));
  return (
    <HotelsScreen
      // A new place or number from the home starts the search again from them.
      key={`${destinationId ?? "any"}-${guests ?? "any"}`}
      tabBar={<AppTabBar />}
      start={{ destinationId, guests }}
    />
  );
}
