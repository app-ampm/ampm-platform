import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const GuestsListScreen = teamScreen("GuestsListScreen");

export default function GuestsRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <GuestsListScreen weddingId={firstParam(wedding)} tabBar={<AppTabBar />} />;
}
