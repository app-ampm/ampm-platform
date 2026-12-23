import { useStaffDashboard, useTaskOverview } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import { useWaitingChats } from "@/features/chat-console/use-waiting-chats";
import { dueNow } from "@/features/tasks/tasks.format";

import { hasStaffArea, type StaffAreaKey } from "./staff-areas";

/** Once a minute is often enough for a number in the menu. */
const REFRESH_MS = 60_000;

/**
 * What is waiting, for the gold counts of the menu and the phone's tabs: clients whose chat AMPM has still
 * to answer, as the inbox counts them, enquiries waiting for the hotel team, and the person's own tasks that
 * are late or due today. Asked only for the areas the person has; nothing while a count is unknown.
 *
 *   const waiting = useStaffWaiting(me);
 *   waiting.enquiries // 7
 */
export function useStaffWaiting(
  me: MeResponse | undefined,
): Readonly<Partial<Record<StaffAreaKey, number>>> {
  const hasChat = me !== undefined && hasStaffArea(me, "chat");
  const hasEnquiries = me !== undefined && hasStaffArea(me, "enquiries");
  const hasTasks = me !== undefined && hasStaffArea(me, "tasks");
  const chats = useWaitingChats({ enabled: hasChat, refetchInterval: REFRESH_MS });
  const dashboard = useStaffDashboard({ enabled: hasEnquiries });
  const mine = useTaskOverview({ who: "mine" }, { enabled: hasTasks, refetchInterval: REFRESH_MS });
  return {
    chat: hasChat ? (chats.count ?? 0) : 0,
    enquiries: hasEnquiries ? (dashboard.data?.enquiries?.waiting ?? 0) : 0,
    tasks: hasTasks && mine.data ? dueNow(mine.data.counts) : 0,
  };
}
