import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { firstParam } from "@/navigation/params";

const DeparturesScreen = teamScreen("DeparturesScreen");

export default function DeparturesRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <DeparturesScreen weddingId={firstParam(wedding)} tabBar={<AppTabBar />} />;
}
