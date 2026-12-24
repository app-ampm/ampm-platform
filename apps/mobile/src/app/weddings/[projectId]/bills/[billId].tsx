import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const BillScreen = teamScreen("BillScreen");

export default function WeddingBillRoute() {
  const { projectId, billId } = useLocalSearchParams<{ projectId: string; billId: string }>();
  // Another invoice is another page: a sheet open on the last one never carries over to it.
  return <BillScreen key={billId} projectId={projectId} billId={billId} tabBar={<AppTabBar />} />;
}
