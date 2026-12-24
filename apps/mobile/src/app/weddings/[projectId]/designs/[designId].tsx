import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const DesignScreen = teamScreen("DesignScreen");

export default function WeddingDesignRoute() {
  const { projectId, designId } = useLocalSearchParams<{ projectId: string; designId: string }>();
  // Another design is another page: a sheet open on the last one never carries over to it.
  return (
    <DesignScreen key={designId} projectId={projectId} designId={designId} tabBar={<AppTabBar />} />
  );
}
