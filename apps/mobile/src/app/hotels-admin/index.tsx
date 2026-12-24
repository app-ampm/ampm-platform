import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { parseFreshness } from "@/features/hotels-admin/hotel-catalogue-filters";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HotelsListScreen = teamScreen("HotelsListScreen");

export default function HotelsListRoute() {
  const { freshness } = useLocalSearchParams<{ freshness?: string }>();
  return <HotelsListScreen tabBar={<AppTabBar />} freshness={parseFreshness(freshness)} />;
}
