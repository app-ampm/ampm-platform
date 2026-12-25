import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const HeadcountScreen = teamScreen("HeadcountScreen");

export default function HeadcountRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <HeadcountScreen weddingId={firstParam(wedding)} tabBar={<AppTabBar />} />;
}
