import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const TasksScreen = teamScreen("TasksScreen");

/** TW-70, the team's tasks: `?wedding=<id>` opens on one wedding's, `?who=mine` on the reader's own. */
export default function TasksRoute() {
  const { wedding, who } = useLocalSearchParams<{ wedding?: string; who?: string }>();
  // Opened again on something else, it starts afresh on that.
  return (
    <TasksScreen
      key={`${wedding ?? ""} ${who ?? ""}`}
      projectId={wedding}
      isMine={who === "mine"}
      tabBar={<AppTabBar />}
    />
  );
}
