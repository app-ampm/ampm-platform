import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const GuestHelpScreen = teamScreen("GuestHelpScreen");

/** TW-57: the guests of a wedding who need its team. */
export default function GuestHelpRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <GuestHelpScreen weddingId={firstParam(wedding)} tabBar={<AppTabBar />} />;
}
