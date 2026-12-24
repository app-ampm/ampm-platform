import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const TeamRequestScreen = teamScreen("TeamRequestScreen");

/** TW-42, one request. Another is another page: what is half typed on the last one never carries over. */
export default function TeamRequestRoute() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  return <TeamRequestScreen key={requestId} requestId={requestId} tabBar={<AppTabBar />} />;
}
