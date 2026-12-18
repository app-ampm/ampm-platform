import { DocumentsAdminScreen } from "@/features/admin/documents-admin-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function DocumentsAdminRoute() {
  return <DocumentsAdminScreen tabBar={<AppTabBar />} />;
}
