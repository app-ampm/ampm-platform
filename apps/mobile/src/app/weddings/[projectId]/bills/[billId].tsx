import { useLocalSearchParams } from "expo-router";

import { BillScreen } from "@/features/wedding-payments/bill-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function WeddingBillRoute() {
  const { projectId, billId } = useLocalSearchParams<{ projectId: string; billId: string }>();
  // Another invoice is another page: a sheet open on the last one never carries over to it.
  return <BillScreen key={billId} projectId={projectId} billId={billId} tabBar={<AppTabBar />} />;
}
