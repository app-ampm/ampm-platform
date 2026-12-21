import type { ReactNode } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

import { EmptyState, Screen, useLayoutAt } from "@ampm/ui";

import { ConsoleFrame } from "./console-frame";
import { ConsoleHeader } from "./console-header";
import { ConsoleQueue } from "./console-queue";
import { consoleHref, type ConsoleView } from "./console.format";

/** Beside the queue at a desk until a chat is chosen. */
function NothingOpen() {
  return (
    <View className="min-w-0 flex-1">
      <EmptyState
        icon="message"
        title="Choose a chat"
        description="It opens here, beside who the client is."
        testID="console-none-open"
      />
    </View>
  );
}

/**
 * TW-98, the team's inbox (Admin-Inbox, Team-Inbox; W4 slice 4d, D-223), at `/chat`: who is waiting for
 * AMPM. On a phone and a tablet a chat opens on its own page; from 1024 it opens beside the queue, at
 * its own address in place of this one. The route passes the tab bar.
 */
export function ChatConsoleScreen({
  view,
  tabBar,
}: {
  readonly view: ConsoleView;
  readonly tabBar?: ReactNode;
}) {
  const isSplit = useLayoutAt("lg");
  const router = useRouter();
  if (isSplit)
    return (
      <ConsoleFrame view={view} onOpen={(id) => router.replace(consoleHref(view, id))}>
        <NothingOpen />
      </ConsoleFrame>
    );
  return (
    <Screen width="wide" tabBar={tabBar} header={<ConsoleHeader view={view} />}>
      <ConsoleQueue view={view} onOpen={(id) => router.push(consoleHref(view, id))} />
    </Screen>
  );
}
