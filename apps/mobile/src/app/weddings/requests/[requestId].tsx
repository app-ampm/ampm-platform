import { useLocalSearchParams } from "expo-router";

import { TeamRequestScreen } from "@/features/wedding-requests/team-request-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

/** TW-42, one request. Another is another page: what is half typed on the last one never carries over. */
export default function TeamRequestRoute() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  return <TeamRequestScreen key={requestId} requestId={requestId} tabBar={<AppTabBar />} />;
}
