import { FieldNotesScreen } from "@/features/field-notes/field-notes-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";
import { NotFoundScreen } from "@/navigation/not-found-screen";
import { showsTrialScreens } from "@/navigation/trial-screens";

/**
 * The staff workspace's Tasks area: the sprint 2 offline spike (docs/review/build-plan.md §11.4)
 * until the real task screens replace it. Not found in a production build (D-247).
 */
export default function FieldNotesRoute() {
  if (!showsTrialScreens()) return <NotFoundScreen />;
  return <FieldNotesScreen tabBar={<AppTabBar />} />;
}
