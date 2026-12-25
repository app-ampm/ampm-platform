import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const TravelScreen = teamScreen("TravelScreen");

export default function TravelRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <TravelScreen weddingId={firstParam(wedding)} tabBar={<AppTabBar />} />;
}
