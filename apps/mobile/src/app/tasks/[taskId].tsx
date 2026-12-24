import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const TaskScreen = teamScreen("TaskScreen");

/** TW-71, one task. Another task is another page: what is half typed on the last one never carries over. */
export default function TaskRoute() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  return <TaskScreen key={taskId} taskId={taskId} tabBar={<AppTabBar />} />;
}
