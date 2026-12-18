import { LegalTextsScreen } from "@/features/admin/legal-texts-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function LegalTextsRoute() {
  return <LegalTextsScreen tabBar={<AppTabBar />} />;
}
