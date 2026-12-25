import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const GuestsListScreen = teamScreen("GuestsListScreen");

export default function GuestsRoute() {
  const params = useLocalSearchParams<{ wedding?: string; function?: string; answer?: string }>();
  return (
    <GuestsListScreen
      weddingId={firstParam(params.wedding)}
      functionId={firstParam(params.function)}
      answer={firstParam(params.answer)}
      tabBar={<AppTabBar />}
    />
  );
}
