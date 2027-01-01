import { useRouter } from "expo-router";

import { useChatConsole } from "@ampm/api-client";
import { FilterChip, ScreenHeader, ScrollRow, Stack } from "@ampm/ui";

import { CONSOLE_VIEWS, type ConsoleView } from "./console-address";
import { lateRule, waitingLine } from "./console.format";
import { useWaitingChats } from "./use-waiting-chats";

/**
 * The top of the client chats (AConsole): how many clients wait for AMPM, when a chat is late, and whose chats to
 * show. It counts who waits whichever view is open.
 *
 *   <ConsoleHeader view="waiting" />
 */
export function ConsoleHeader({ view }: { readonly view: ConsoleView }) {
  const router = useRouter();
  const waiting = useWaitingChats();
  const alertMinutes = useChatConsole().data?.unassignedAlertMinutes;
  const late = alertMinutes === undefined ? null : lateRule(alertMinutes);
  const lines = [waitingLine(waiting.count, waiting.isFloor), late].filter(Boolean);
  return (
    <Stack gap={5}>
      <ScreenHeader title="Chats" subtitle={lines.join(". ") || undefined} />
      <ScrollRow bleeds accessibilityLabel="Which chats to show" testID="console-views">
        {CONSOLE_VIEWS.map(({ value, label }) => (
          <FilterChip
            key={value}
            label={label}
            count={value === "waiting" ? (waiting.count ?? undefined) : undefined}
            selected={value === view}
            onPress={() => router.setParams({ view: value === "waiting" ? undefined : value })}
            testID={`console-views-${value}`}
          />
        ))}
      </ScrollRow>
    </Stack>
  );
}
