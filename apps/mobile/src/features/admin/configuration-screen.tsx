import { use, type ReactNode } from "react";

import { TeamLookContext } from "@/navigation/team-look";

import { RulesOldPage } from "./rules-old-page";
import { RulesPage } from "./rules-page";

export interface ConfigurationScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The rules AMPM works by (Admin-Rules): every value that is a setting, not code, as one line. The Super Admin
 * changes one there; Finance opens it to read (the server decides, by `admin.configurations.read` and `.update`).
 * The messages have their own page.
 *
 *   <ConfigurationScreen tabBar={<AppTabBar />} />
 */
export function ConfigurationScreen({ tabBar }: ConfigurationScreenProps) {
  const isNewLook = use(TeamLookContext) !== null;
  return isNewLook ? <RulesPage tabBar={tabBar} /> : <RulesOldPage tabBar={tabBar} />;
}
