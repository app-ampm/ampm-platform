import { useLocalSearchParams } from "expo-router";

import { HotelsListScreen } from "@/features/hotels-admin/hotels-list-screen";
import { parseStaleOnly } from "@/features/hotels-admin/stale-rates-filter";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function HotelsListRoute() {
  const { freshness } = useLocalSearchParams<{ freshness?: string }>();
  return <HotelsListScreen tabBar={<AppTabBar />} staleOnly={parseStaleOnly(freshness)} />;
}
