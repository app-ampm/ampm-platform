import { ReconciliationScreen } from "@/features/finance/reconciliation-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function ReconciliationRoute() {
  return <ReconciliationScreen tabBar={<AppTabBar />} />;
}
