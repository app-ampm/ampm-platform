import { useLocalSearchParams } from "expo-router";

import { HotelsListScreen } from "@/features/hotels-admin/hotels-list-screen";
import { parseFreshness } from "@/features/hotels-admin/hotel-catalogue-filters";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function HotelsListRoute() {
  const { freshness } = useLocalSearchParams<{ freshness?: string }>();
  return <HotelsListScreen tabBar={<AppTabBar />} freshness={parseFreshness(freshness)} />;
}
