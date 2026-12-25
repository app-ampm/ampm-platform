import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const RoomingScreen = teamScreen("RoomingScreen");

export default function RoomingRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <RoomingScreen weddingId={firstParam(wedding)} tabBar={<AppTabBar />} />;
}
