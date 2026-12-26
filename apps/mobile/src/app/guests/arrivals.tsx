import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const ArrivalsScreen = teamScreen("ArrivalsScreen");

export default function ArrivalsRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <ArrivalsScreen weddingId={firstParam(wedding)} tabBar={<AppTabBar />} />;
}
