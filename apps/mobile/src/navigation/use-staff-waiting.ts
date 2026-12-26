import { useStaffDashboard, useTaskOverview, useTeamRequestCounts } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import { useWaitingChats } from "@/features/chat-console/use-waiting-chats";
import { dueNow } from "@/features/tasks/tasks.format";
import { useTeamRequestPermissions } from "@/features/wedding-requests/use-team-request-permissions";

import type { StaffAreaKey } from "./staff-area.types";
import { hasStaffArea } from "./staff-areas";

/** Once a minute is often enough for a number in the menu. */
const REFRESH_MS = 60_000;

/**
 * What is waiting, for the gold counts of the menu and the phone's tabs: clients whose chat AMPM has still
 * to answer, as the inbox counts them, enquiries waiting for the hotel team, what a family asked that this
 * person may take on or has still to answer, and their own tasks that are late or due today. Asked only for the
 * areas the person has; nothing while a count is unknown.
 *
 *   const waiting = useStaffWaiting(me);
 *   waiting.enquiries // 7
 */
export function useStaffWaiting(
  me: MeResponse | undefined,
): Readonly<Partial<Record<StaffAreaKey, number>>> {
  const hasChat = me !== undefined && hasStaffArea(me, "chat");
  const hasEnquiries = me !== undefined && hasStaffArea(me, "enquiries");
  const { canOpen: hasRequests } = useTeamRequestPermissions();
  const hasTasks = me !== undefined && hasStaffArea(me, "tasks");
  const chats = useWaitingChats({ enabled: hasChat, refetchInterval: REFRESH_MS });
  const dashboard = useStaffDashboard({ enabled: hasEnquiries });
  const requests = useTeamRequestCounts(undefined, {
    enabled: hasRequests,
    refetchInterval: REFRESH_MS,
  });
  const mine = useTaskOverview({ who: "mine" }, { enabled: hasTasks, refetchInterval: REFRESH_MS });
  return {
    chat: hasChat ? (chats.count ?? 0) : 0,
    enquiries: hasEnquiries ? (dashboard.data?.enquiries?.waiting ?? 0) : 0,
    weddings: hasRequests ? (requests.data?.forYou ?? 0) : 0,
    tasks: hasTasks && mine.data ? dueNow(mine.data.counts) : 0,
  };
}
