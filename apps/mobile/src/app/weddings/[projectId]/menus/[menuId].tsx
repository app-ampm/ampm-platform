import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const MenuScreen = teamScreen("MenuScreen");

export default function WeddingMenuRoute() {
  const params = useLocalSearchParams<{ projectId: string; menuId: string }>();
  // Another menu is another page: a sheet open on the last one never carries over to it.
  return <MenuScreen key={params.menuId} {...params} tabBar={<AppTabBar />} />;
}
