import { useRouter } from "expo-router";

import { useChatConsole, useConversations } from "@ampm/api-client";
import { ScreenHeader, SegmentedControl, Stack } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { CONSOLE_VIEWS, inboxTitle, lateRule, viewQuery, type ConsoleView } from "./console.format";

/**
 * The inbox's header (Admin-Inbox, Team-Inbox): how many clients wait for AMPM, when a chat is late,
 * and whose chats to show. The title counts who waits whichever view is open.
 */
export function ConsoleHeader({ view }: { readonly view: ConsoleView }) {
  const router = useRouter();
  const { isWide, isDesktop } = useWindowClass();
  const waiting = useConversations(viewQuery("waiting"));
  const alertMinutes = useChatConsole().data?.unassignedAlertMinutes;
  const views = (
    <SegmentedControl
      options={CONSOLE_VIEWS}
      value={view}
      onChange={(next) => router.setParams({ view: next === "waiting" ? undefined : next })}
      scrollable={!isWide}
      accessibilityLabel="Which chats to show"
      testID="console-views"
    />
  );
  const header = (
    <ScreenHeader
      title={inboxTitle(
        waiting.isPending || waiting.isError ? null : waiting.items.length,
        waiting.hasMore,
      )}
      subtitle={alertMinutes === undefined ? undefined : lateRule(alertMinutes)}
      actions={isDesktop ? views : undefined}
    />
  );
  // On a tablet held upright the five views have no room beside the title.
  if (isDesktop) return header;
  return (
    <Stack gap={3.5}>
      {header}
      {views}
    </Stack>
  );
}
