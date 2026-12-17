import { PlansScreen } from "@/features/plans-admin/plans-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PlansRoute() {
  return <PlansScreen tabBar={<AppTabBar />} />;
}
