import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const SentBatchScreen = teamScreen("SentBatchScreen");

/** TW-41: what was sent, and what came of it. */
export default function SentBatchRoute() {
  const params = useLocalSearchParams<{ projectId: string; batchId: string }>();
  return <SentBatchScreen key={params.batchId} {...params} tabBar={<AppTabBar />} />;
}
