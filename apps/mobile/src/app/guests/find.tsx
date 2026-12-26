import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const FindGuestScreen = teamScreen("FindGuestScreen");

export default function FindGuestRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <FindGuestScreen weddingId={firstParam(wedding)} tabBar={<AppTabBar />} />;
}
